import Phaser from 'phaser';
import type { AABB, Vec2 } from '@/gameplay/collision/types';
import { GAME_CONFIG } from '@/config/game-config';
import { FrameClock } from '@/core/frame-clock';
import { EventBus } from '@/core/event-bus';
import { InputBuffer } from '@/gameplay/input/input-buffer';
import { TouchControls } from '@/gameplay/input/touch-controls';
import { PlayerController } from '@/gameplay/player/player-controller';
import { WeaponManager } from '@/gameplay/weapon/weapon-manager';
import { WEAPON_REGISTRY, PICKUP_RADIUS } from '@/config/weapon-config';
import { CombatSystem } from '@/gameplay/combat/combat-system';
import type { CombatantView, CombatEvents } from '@/gameplay/combat/types';
import { EnemyAI } from '@/gameplay/ai/enemy-ai';
import { BASIC_ENEMY_CONFIG, ENEMY_ARCHETYPE_PRESENTATION, ENEMY_CONFIG_BY_KIND } from '@/config/enemy-config';
import type { EnemyConfig, PlayerView } from '@/gameplay/ai/types';
import { makeMoveResolver } from '@/gameplay/collision/move-resolver';
import { checkLineOfSight } from '@/gameplay/collision/line-of-sight';
import { CameraController } from '@/gameplay/camera/camera-controller';
import { SceneFlow } from '@/gameplay/scene/scene-flow';
import { DurabilityHud } from '@/gameplay/hud/durability-hud';
import { HUD_CONFIG } from '@/config/hud-config';
import { WeaponPickupField } from '@/gameplay/weapon/weapon-pickup-field';
import { swapWeaponFromPickup } from '@/gameplay/weapon/weapon-swap';
import { PickupTargetTracker } from '@/gameplay/collision/pickup-target';
import { HitLedger } from '@/gameplay/collision/hit-ledger';
import { isTargetInAttackSector } from '@/gameplay/collision/attack-sector';
import { InputDeviceManager } from '@/gameplay/input/input-device';
import { DeathSequence } from '@/gameplay/animation/death-sequence';
import { FighterAvatar } from '@/gameplay/animation/fighter-avatar';
import { actionTimeline, advanceAvatarCycle } from '@/gameplay/animation/action-choreography';
import { selectMotion, type AnimView, type MotionKey } from '@/gameplay/animation/animation-selector';
import { ImpactFeel } from '@/gameplay/feel/impact-feel';
import { SkillEffects } from '@/gameplay/feel/skill-effects';
import { TelegraphDecals } from '@/gameplay/feel/telegraph-decals';
import { GroundShadow } from '@/gameplay/feel/ground-shadow';
import type { TelegraphDecal } from '@/gameplay/feel/types';
import { FEEL_CONFIG, type FeelWeight } from '@/config/feel-config';
import { TOUCH_CONFIG } from '@/config/touch-config';
import { AUDIO_CONFIG } from '@/config/audio-config';
import { solveEnemyIntent } from '@/gameplay/hud/enemy-intent';
import { solveOffscreenIndicator } from '@/gameplay/hud/offscreen-indicator';
import { ENVIRONMENT_PROP_PLACEMENTS } from '@/config/environment-config';
import { DEFAULT_LEVEL_ID, getLevelConfig, getNextLevel } from '@/config/level-config';
import { LevelProgressStore } from '@/gameplay/level/level-progress';
import type { LevelConfig, LevelEnemyEncounter } from '@/gameplay/level/types';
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

interface BattleSceneData {
  levelId?: string;
}

/**
 * BattleScene —— 手机横屏触控 + 全 Core/Foundation 系统集成战斗切片(含相机)。
 *
 * 链路:pointer → TouchControls → 帧钟固定步 → PlayerController(武器/碰撞解算)↔ CombatSystem
 * (一击必杀 + hit-stop + 耐久)↔ EnemyAI(感知/追击/telegraph)↔ CameraController(逻辑时钟
 * look-ahead 跟随 + 死区 + 斩杀震动 + 玩家死亡凝止无震)。世界相机跟随玩家滚动;UI 相机独立承载
 * 触控/HUD(不随世界、不震动 —— ADR-005「HUD 层不震动」)。
 */
export class BattleScene extends Phaser.Scene {
  private level: LevelConfig = getLevelConfig(DEFAULT_LEVEL_ID);
  private readonly progress = new LevelProgressStore();
  private clock!: FrameClock;
  private bus!: EventBus<CombatEvents>;
  private controls!: TouchControls;
  private player!: PlayerController;
  private weapon!: WeaponManager;
  private combat!: CombatSystem;
  private enemy!: EnemyAI;
  private currentEnemyConfig: EnemyConfig = BASIC_ENEMY_CONFIG;
  private currentEnemyEncounter!: LevelEnemyEncounter;
  private camera!: CameraController;
  private sceneFlow!: SceneFlow;
  private durabilityHud!: DurabilityHud;
  private hudElapsedSec = 0;
  private pickupField!: WeaponPickupField;
  private pickupTracker!: PickupTargetTracker;
  private pickupTargetId: number | null = null;
  private readonly playerHitLedger = new HitLedger();
  private readonly enemyHitLedger = new HitLedger();
  private pickupPrompt!: Phaser.GameObjects.Text;
  private inputDevice!: InputDeviceManager;
  private deathSeq!: DeathSequence;
  private obstacles: AABB[] = [];

  // 表现层(feel):打击感 / 立体感 / 动作指示
  private impact!: ImpactFeel;
  private decals!: TelegraphDecals;
  private shadow!: GroundShadow;
  private skillEffects!: SkillEffects;
  /** 当前相机缩放(战斗态微推近,逻辑帧 lerp)。 */
  private currentZoom = FEEL_CONFIG.depth.zoom.explore;

  private playerView!: CombatantView & PlayerView;
  private playerAlive = true;
  private spawnIndex = 0;
  private defeatedEnemies = 0;
  private enemyRespawnTimer = 0;
  private levelComplete = false;
  private gamePaused = false;
  private victoryOverlay: Phaser.GameObjects.Container | null = null;
  private pauseOverlay!: Phaser.GameObjects.Container;
  private pauseButton!: Phaser.GameObjects.Container;
  private deathText!: Phaser.GameObjects.Text;
  private battleMusic: Phaser.Sound.BaseSound | null = null;
  private durabilityText = '';
  private combatModeActive = false;
  private appliedLerp = 0.1;
  /** 武器拾取精灵基础缩放 — 目标显示高52px（约角色高1/2.3，符合视觉层次）。 */
  private weaponBaseScale = 0.1;

  // 渲染
  private gfx!: Phaser.GameObjects.Graphics;
  /** 方向动作表身体 + 独立武器 + 残影的角色表现器。 */
  private playerRig!: FighterAvatar;
  private enemyRig!: FighterAvatar;
  /** 姿态循环相位(行走/呼吸),每逻辑帧推进 —— 绝不用墙钟。 */
  private playerCycle = 0;
  private enemyCycle = 0;
  /** 死亡已历帧(驱动瘫倒姿态)。 */
  private playerDeathFrames = 0;
  private enemyDeathFrames = 0;
  private floor!: Phaser.GameObjects.Image;
  private floorEchoes: Phaser.GameObjects.Image[] = [];
  private worldExtension!: Phaser.GameObjects.Rectangle;
  private zoneLines!: Phaser.GameObjects.Graphics;
  private atmosphereGfx!: Phaser.GameObjects.Graphics;
  private environmentProps: Phaser.GameObjects.Image[] = [];
  private readonly pickupSprites = new Map<number, Phaser.GameObjects.Sprite>();
  private followProxy!: Phaser.GameObjects.Rectangle;
  /** 贴地层(depth 2):落地投影 + 动作指示扇形 —— 压在角色精灵之下,不遮挡动作。 */
  private groundGfx!: Phaser.GameObjects.Graphics;
  /** 空中层(depth 14):刀弧 / 墨溅 / 切割闪线 —— 浮于角色之上。 */
  private airGfx!: Phaser.GameObjects.Graphics;
  /** 视差远景层(不参与世界滚动的 1:1 跟随)。 */
  private parallaxFar!: Phaser.GameObjects.Graphics;
  private parallaxMid!: Phaser.GameObjects.Graphics;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  /** 边缘压暗(UI 相机层,固定屏幕空间)。 */
  private vignette!: Phaser.GameObjects.Graphics;
  private impactFlashGfx!: Phaser.GameObjects.Graphics;
  private impactFlashFrames = 0;
  private hud!: Phaser.GameObjects.Text;
  private levelHud!: Phaser.GameObjects.Text;
  private objectiveHud!: Phaser.GameObjects.Text;
  private enemyHud!: Phaser.GameObjects.Text;
  private enemyIntentGfx!: Phaser.GameObjects.Graphics;
  private encounterBanner!: Phaser.GameObjects.Text;
  private encounterBannerFrames = 0;
  private hudGfx!: Phaser.GameObjects.Graphics;

  private readonly onEscape = (): void => {
    if (!this.levelComplete && this.playerAlive) this.togglePause();
  };

  constructor() {
    super({ key: 'BattleScene' });
  }

  init(data: BattleSceneData): void {
    this.level = getLevelConfig(data?.levelId);
  }

  preload(): void {
    // 资源已由 PreloadScene 预加载至 Phaser 纹理缓存，此处无需重复加载。
    // Phaser 遇到已缓存 key 会直接跳过，保留此空方法备注供将来离线包分支使用。
  }

  create(): void {
    const { width, height } = GAME_CONFIG;
    this.spawnIndex = 0;
    this.defeatedEnemies = 0;
    this.enemyRespawnTimer = 0;
    this.levelComplete = false;
    this.gamePaused = false;
    this.victoryOverlay = null;
    this.playerAlive = true;
    this.hudElapsedSec = 0;
    this.pickupTargetId = null;
    this.durabilityText = '';
    this.combatModeActive = false;
    this.appliedLerp = 0.1;
    this.currentZoom = FEEL_CONFIG.depth.zoom.explore;
    this.playerCycle = 0;
    this.enemyCycle = 0;
    this.playerDeathFrames = 0;
    this.enemyDeathFrames = 0;
    this.impactFlashFrames = 0;
    this.encounterBannerFrames = 0;
    this.pickupSprites.clear();
    this.floorEchoes = [];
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
    this.inputDevice = new InputDeviceManager();
    this.controls = new TouchControls(
      this,
      this.clock,
      buffer,
      TOUCH_CONFIG,
      (kind) => {
        this.inputDevice.notifyDiscreteInput(kind);
        this.controls?.setTouchUiVisible(kind === 'touch');
      },
    );
    this.player = new PlayerController({
      input: this.controls,
      weapon: {
        canBlock: () => this.weapon.canBlock(),
        isEmptyHanded: () => this.weapon.isEmptyHanded(),
        getAttackFrames: () => this.weapon.getAttackFrames(),
      },
      move: makeMoveResolver({ x: PLAYER_RADIUS, y: PLAYER_RADIUS }, this.obstacles),
      initialPosition: { ...this.level.playerStart },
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
          this.player?.onWeaponBroken();
          this.durabilityText = '';
        }
        if (name === 'DURABILITY_CHANGED' || name === 'WEAPON_PICKED_UP') {
          const p = payload as { current: number; max: number; severity: string };
          this.durabilityText = `${p.current}/${p.max} ${p.severity}`;
        }
      },
      positionProvider: () => this.player.getPosition(),
    });
    this.weapon.equipStartingWeapon(this.level.startingWeaponId);

    this.playerView = {
      id: PLAYER_ID,
      getPosition: () => this.player.getPosition(),
      getFacing: () => this.player.getFacing(),
      is_invincible: () => this.player.is_invincible(),
      is_parrying: () => this.player.is_parrying(),
      is_blocking: () => this.player.is_blocking(),
      isAlive: () => this.playerAlive,
      isEnemy: () => false,
      getActionStateView: () => this.player.getActionStateView(),
    };

    this.enemy = this.spawnEnemy();

    this.combat = new CombatSystem({
      clock: this.clock,
      events: this.bus,
      getCombatant: (id) => (id === PLAYER_ID ? this.playerView : id === this.enemy.id ? this.enemy : undefined),
      getWeapon: (id) => (id === PLAYER_ID && !this.weapon.isEmptyHanded() ? this.weapon : undefined),
      getLivingEnemyCount: () => this.level.enemyEncounters.length - this.defeatedEnemies,
    });

    // 拾取(collision `PickupTargetTracker` 唯一裁定「拾哪把」;夺刀或死 pillar)
    this.pickupField = new WeaponPickupField();
    this.pickupTracker = new PickupTargetTracker();
    for (const pickup of this.level.weaponPickups) {
      this.pickupField.spawn(
        pickup.weaponId,
        pickup.position,
        WEAPON_REGISTRY[pickup.weaponId].durabilityMax,
      );
    }

    // 设备字形契约(ADR-006 D31,HUD 拾取提示解析)+ 死亡四步序列(ADR-001 D3)
    this.deathSeq = new DeathSequence();

    // 相机(ADR-005):跟随 proxy + 死区 + 世界边界
    this.camera = new CameraController(WORLD, { ...this.level.playerStart });

    // 场景流(ADR-006):death→retry 保暖重生(缓存保留、武器重置 D19);玩家生命周期目标
    this.sceneFlow = new SceneFlow({
      onWarmRespawn: () => {
        this.scene.restart({ levelId: this.level.id });
      },
      lifecycleTargets: [{ suspend: () => this.player.suspend(), resume: () => this.player.resume() }],
    });
    this.camera.setOnDeathHoldComplete(() => this.sceneFlow.warmRespawn());

    // 世界图元:三段水墨地表按章节色调复用，边缘道具留出中央交战阅读区。
    this.floor = this.add.image(WORLD.x, WORLD.y, 'map_huanlan_shrine_ink')
      .setOrigin(0)
      .setDisplaySize(2000, WORLD.height)
      .setTint(this.level.atmosphere.groundTint)
      .setDepth(0);
    // 扩展区焦墨底托住半透明复用地表，避免图缘露底。
    this.worldExtension = this.add.rectangle(2000, 0, 4000, WORLD.height, 0x0e0c09).setOrigin(0).setDepth(0);
    this.floorEchoes = [
      this.add.image(2000, WORLD.y, 'map_huanlan_shrine_ink')
        .setOrigin(0)
        .setDisplaySize(2000, WORLD.height)
        .setFlipX(true)
        .setTint(this.level.atmosphere.groundTint)
        .setAlpha(0.68)
        .setDepth(0.1),
      this.add.image(4000, WORLD.y, 'map_huanlan_shrine_ink')
        .setOrigin(0)
        .setDisplaySize(2000, WORLD.height)
        .setTint(this.level.atmosphere.groundTint)
        .setAlpha(0.56)
        .setDepth(0.1),
    ];
    // 区域分隔线（朱砂墨线，提示玩家越过边界）
    this.zoneLines = this.add.graphics()
      .lineStyle(2, this.level.atmosphere.accentColor, 0.25)
      .lineBetween(2000, 0, 2000, WORLD.height)
      .lineStyle(2, this.level.atmosphere.accentColor, 0.15)
      .lineBetween(4000, 0, 4000, WORLD.height)
      .setDepth(1);
    // 视差层(远山/云墨):随相机以 <1 系数滚动 → 纵深。建在底图之上、贴地层之下。
    this.parallaxFar = this.add.graphics().setDepth(0.5);
    this.parallaxMid = this.add.graphics().setDepth(0.7);
    this.atmosphereGfx = this.add.graphics().setDepth(1.4);
    this.paintParallax();

    this.environmentProps = [];
    this.spawnEnvironmentProps();
    this.gfx = this.add.graphics().setDepth(3);
    // 贴地层压在角色(depth 10+)之下 —— 投影与指示扇形不遮挡动作
    this.groundGfx = this.add.graphics().setDepth(2);
    // 空中层浮于角色之上 —— 刀弧/墨溅/闪线
    this.airGfx = this.add.graphics().setDepth(14);

    // 表现层(feel):打击感三段 + 地面指示 + 落地投影
    this.impact = new ImpactFeel();
    this.decals = new TelegraphDecals();
    this.shadow = new GroundShadow();
    this.skillEffects = new SkillEffects();

    // 武器拾取精灵缩放:取任意一把武器纹理采样高度，目标显示52px
    const firstWpnKey = `wpn_long_saber`;
    if (this.textures.exists(firstWpnKey)) {
      const wpnSrc = this.textures.get(firstWpnKey).getSourceImage() as HTMLImageElement;
      const wpnH = wpnSrc.naturalHeight || wpnSrc.height || 512;
      this.weaponBaseScale = 52 / wpnH;
    }

    this.playerRig = new FighterAvatar(this, 'fighter_directional', 'wpn_long_saber', 'player');
    this.playerRig.setDepth(6);
    this.enemyRig = new FighterAvatar(this, 'fighter_directional', 'wpn_long_saber', 'enemy');
    this.enemyRig.setDepth(6);
    this.followProxy = this.add.rectangle(this.level.playerStart.x, this.level.playerStart.y, 2, 2, 0x000000, 0);
    // 拾取提示(世界空间,浮于目标武器上方;HUD GDD §7)
    this.pickupPrompt = this.add
      .text(0, 0, '', { fontFamily: 'serif', fontSize: '18px', color: '#E7DFCC' })
      .setOrigin(0.5, 1)
      .setDepth(7)
      .setVisible(false);

    // 世界相机:跟随 proxy、死区、边界
    const main = this.cameras.main;
    main.setBounds(WORLD.x, WORLD.y, WORLD.width, WORLD.height);
    main.setZoom(this.currentZoom);
    main.setDeadzone(480, 270);
    main.startFollow(this.followProxy, true, this.appliedLerp, this.appliedLerp);

    this.hud = this.add.text(16, 16, '', { fontFamily: 'monospace', fontSize: '14px', color: '#9E6B3C' });
    this.levelHud = this.add.text(width / 2, 18, `${this.level.chapterLabel} · ${this.level.title}`, {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '21px',
      color: '#E7DFCC',
      stroke: '#1B1712',
      strokeThickness: 4,
    }).setOrigin(0.5, 0).setDepth(1001);
    this.objectiveHud = this.add.text(width - 24, 22, '', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '17px',
      color: '#9E6B3C',
      stroke: '#1B1712',
      strokeThickness: 3,
    }).setOrigin(1, 0).setDepth(1001);
    this.enemyHud = this.add.text(width / 2, HUD_CONFIG.battle.enemyIntentY, '', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '17px',
      color: '#E7DFCC',
      stroke: '#1B1712',
      strokeThickness: 4,
    }).setOrigin(0.5, 0).setDepth(1002);
    this.enemyIntentGfx = this.add.graphics().setDepth(1001);
    this.encounterBanner = this.add.text(width / 2, 142, '', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '30px',
      color: '#E7DFCC',
      stroke: '#1B1712',
      strokeThickness: 6,
    }).setOrigin(0.5, 0).setDepth(1002).setAlpha(0);
    this.updateObjectiveHud();
    this.hudGfx = this.add.graphics().setDepth(1001);
    // 边缘压暗:UI 相机层(固定屏幕空间,不随世界滚动、不震动)
    this.vignette = this.add.graphics().setDepth(999);
    this.paintVignette();
    this.impactFlashGfx = this.add.graphics().setDepth(1100);
    this.pauseButton = this.createPauseButton();
    this.pauseOverlay = this.createPauseOverlay();
    this.deathText = this.add.text(width / 2, height / 2, '身死', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '92px',
      color: '#E7DFCC',
      stroke: '#1B1712',
      strokeThickness: 8,
    }).setOrigin(0.5).setDepth(2300).setVisible(false);

    // UI 相机:独立承载触控 + HUD,不随世界、不震动
    this.uiCamera = this.cameras.add(0, 0, width, height);
    const uiObjects: Phaser.GameObjects.GameObject[] = [
      ...this.controls.getDisplayObjects(),
      this.hud,
      this.levelHud,
      this.objectiveHud,
      this.enemyHud,
      this.enemyIntentGfx,
      this.encounterBanner,
      this.hudGfx,
      this.vignette,
      this.impactFlashGfx,
      this.pauseButton,
      this.pauseOverlay,
      this.deathText,
    ];
    const worldObjects: Phaser.GameObjects.GameObject[] = [this.floor, ...this.floorEchoes, this.worldExtension, this.zoneLines, this.gfx, this.groundGfx, this.airGfx, this.parallaxFar, this.parallaxMid, this.atmosphereGfx, ...this.environmentProps, this.playerRig.container, this.enemyRig.container, this.followProxy, this.pickupPrompt];
    main.ignore(uiObjects);
    this.uiCamera.ignore(worldObjects);

    this.bus.on('ENEMY_KILLED', () => {
      const wid = this.currentEnemyConfig.weaponId;
      const archetype = ENEMY_ARCHETYPE_PRESENTATION[this.currentEnemyEncounter.kind];
      const droppedDurability = Math.max(1, Math.round(WEAPON_REGISTRY[wid].durabilityMax * archetype.dropDurabilityRatio));
      this.pickupField.spawn(wid, this.enemy.getPosition(), droppedDurability);
      this.enemy.onKilled();
      this.defeatedEnemies += 1;
      this.updateObjectiveHud();
      if (this.defeatedEnemies < this.level.enemyEncounters.length) {
        this.enemyRespawnTimer = 45;
      }
      // 震动**不在此发** —— 锚点是冻结释放帧(KILL_FREEZE_EXIT,ADR-005 D27)。
      // 命中当帧就震会把"顿一下再炸开"读成软绵一抖。
    });
    this.bus.on('VICTORY', () => {
      this.levelComplete = true;
      this.enemyRespawnTimer = 0;
      this.pauseButton.setVisible(false);
      this.setBattleMusicVolume(AUDIO_CONFIG.battleMusic.pausedVolume);
      this.progress.complete(this.level.id);
      this.time.delayedCall(650, () => this.showVictoryOverlay());
    });
    this.bus.on('PLAYER_DIED', () => {
      this.playerAlive = false;
      this.player.setDisabled(true);
      this.controls.setVisible(false);
      this.setBattleMusicVolume(AUDIO_CONFIG.battleMusic.deathVolume);
      this.showDeathBeat();
      this.pauseButton.setVisible(false);
      this.camera.playDeathBeat(); // 承受的暴力 → 凝止无震(D28)
      this.deathSeq.start(true); // 死亡四步:玩家死凝止(shakesOnExit=false)
    });

    // 打击感三段(憋 → 炸 → 回):feel 层消费 combat 已发布的冻结事件,不重复裁决
    this.bus.on('KILL_FREEZE_ENTER', (p) => {
      this.setBattleMusicVolume(AUDIO_CONFIG.battleMusic.hitDuckVolume);
      const weight = (this.weapon.isEmptyHanded() ? 'light' : this.weapon.getCurrentWeapon().weight) as FeelWeight;
      const victimWeight = p.attackerId === PLAYER_ID ? weight : ('medium' as FeelWeight);
      this.impact.onFreezeEnter(p.victimId, p.attackerId, p.freezeFrames, p.direction, 0, victimWeight);
      const sfx = this.impact.consumeSfx();
      if (sfx !== null) this.playCombatSfx(sfx);
    });
    this.bus.on('KILL_FREEZE_EXIT', (p) => {
      if (this.playerAlive && !this.gamePaused) this.setBattleMusicVolume(AUDIO_CONFIG.battleMusic.volume);
      const pos = p.victimId === PLAYER_ID ? this.player.getPosition() : this.enemy.getPosition();
      // 玩家受击 = 承受的暴力 → 抑制震动/飞溅(凝止,ADR-005 D28)
      this.impact.onFreezeExit(p.victimId, pos, p.victimId === PLAYER_ID);
      const sfx = this.impact.consumeSfx();
      if (sfx !== null) this.playCombatSfx(sfx);
      const tier = this.impact.consumeShake();
      if (tier !== null) {
        this.camera.shake(tier); // 施加的暴力 → 释放帧炸开
        this.impactFlashFrames = tier === 'strong' ? 3 : 2;
      }
    });
    // 弹反/格挡/挥空闭环:combat 命中裁定 → 驱动玩家/敌人状态(ADR-002/003)
    this.bus.on('PARRY_SUCCESS', (p) => {
      if (p.defenderId === PLAYER_ID) this.player.onParrySuccess(); // 玩家进 Parrying
      if (p.attackerId === this.enemy.id) this.enemy.onParried(); // 敌人吃 parry_counter_stun 硬直
      if (p.defenderId === PLAYER_ID) this.skillEffects.triggerParry(this.player.getPosition(), this.player.getFacing());
      this.playCombatSfx('parry');
      if (p.defenderId === this.enemy.id && p.attackerId === PLAYER_ID) {
        this.player.onParried();
        this.skillEffects.triggerParry(this.enemy.getPosition(), this.enemy.getFacing());
      }
    });
    this.bus.on('BLOCK_SUCCESS', (p) => {
      if (p.defenderId === PLAYER_ID) this.player.onBlockSuccess(); // 开格挡反击窗
      if (p.defenderId === PLAYER_ID) this.skillEffects.triggerBlock(this.player.getPosition(), this.player.getFacing());
      this.playCombatSfx('block');
    });
    this.bus.on('ATTACK_WHIFFED', (p) => {
      if (p.attackerId === PLAYER_ID) this.player.onAttackWhiffed();
    });

    this.input.keyboard?.on('keydown-ESC', this.onEscape);
    this.showEncounterBanner();
    this.startBattleMusic();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.onShutdown, this);
  }

  /**
   * 视差远景(远山 + 云墨带)。以 <1 系数跟随相机 → 远处移动慢 = 纵深。
   * 一次性画到 Graphics,每帧只改 x(零重绘开销)。
   */
  private paintParallax(): void {
    const w = GAME_CONFIG.width;
    const h = WORLD.height;
    // 远层:低矮墨色山脊。轮廓保持在上半景且足够淡，不能遮住战斗阅读区。
    const far = this.parallaxFar;
    far.clear();
    for (let i = 0; i < 9; i++) {
      const bx = i * (w * 0.42);
      const peak = h * 0.36 + (i % 3) * 20;
      far.fillStyle(0x302820, 0.1);
      far.beginPath();
      far.moveTo(bx, h * 0.46);
      far.lineTo(bx + w * 0.2, peak);
      far.lineTo(bx + w * 0.44, h * 0.46);
      far.closePath();
      far.fillPath();
    }
    // 中层:横向云墨带(比远山快、比地面慢)
    const mid = this.parallaxMid;
    mid.clear();
    for (let i = 0; i < 14; i++) {
      const bx = i * (w * 0.3);
      const by = h * 0.16 + (i % 4) * 26;
      mid.fillStyle(0x3a3028, 0.22).fillEllipse(bx, by, w * 0.26, 46);
    }
  }

  /**
   * 边缘压暗(同心矩形描边叠加,避免额外纹理)。
   * 收注意力到中心 + 压掉画面四角的"平" —— 俯视视角廉价而有效的纵深线索。
   */
  private paintVignette(): void {
    const { width, height } = GAME_CONFIG;
    const v = FEEL_CONFIG.depth.vignette;
    const g = this.vignette;
    g.clear();
    const maxInset = Math.min(width, height) * (1 - v.innerRatio) * 0.5;
    for (let i = 0; i < v.steps; i++) {
      const t = i / v.steps;
      const inset = maxInset * t;
      const thickness = maxInset / v.steps + 1;
      g.lineStyle(thickness, v.color, v.alpha * (1 - t) * (1 - t));
      g.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
    }
  }

  /** 章节雾带与浮尘，位置只依赖逻辑帧，暂停与顿帧时保持确定。 */
  private paintAtmosphere(): void {
    const g = this.atmosphereGfx;
    const level = this.level.atmosphere;
    const cfg = FEEL_CONFIG.depth.atmosphere;
    const frame = this.clock.masterFrame;
    g.clear();

    for (let i = 0; i < cfg.mistBands; i++) {
      const x = (i + 0.5) * (WORLD.width / cfg.mistBands);
      const y = 180 + i * 230 + Math.sin((frame + i * 31) / cfg.moteSwayFrames) * 24;
      g.fillStyle(level.mistColor, level.mistAlpha * (0.7 + (i % 2) * 0.25));
      g.fillEllipse(x, y, WORLD.width / 2.8, cfg.mistBandHeightPx);
    }

    for (let i = 0; i < level.moteCount; i++) {
      const speed = cfg.moteDriftPxPerFrame * (1 + (i % 3) * 0.28);
      const x = (i * 397 + frame * speed) % WORLD.width;
      const baseY = 110 + ((i * 173) % (WORLD.height - 220));
      const y = baseY + Math.sin((frame + i * 19) / cfg.moteSwayFrames) * cfg.moteSwayPx;
      g.fillStyle(level.moteColor, 0.16 + (i % 4) * 0.035);
      g.fillCircle(x, y, cfg.moteRadiusPx + (i % 3) * 0.55);
    }
  }

  /**
   * 环境道具带。前景带(y 大于玩家常驻线)以 `foregroundDepthBias` 压在玩家之上 ——
   * **遮挡是最强的深度线索**,比任何贴图细节都直接。
   */
  private spawnEnvironmentProps(): void {
    for (const prop of ENVIRONMENT_PROP_PLACEMENTS) {
      const texture = `env_${prop.id}`;
      if (!this.textures.exists(texture)) continue;
      const img = this.add.image(prop.x, prop.y, texture)
        .setOrigin(0.5, 1)
        .setScale(prop.scale)
        .setFlipX(prop.flipX ?? false)
        .setAlpha(prop.layer === 'foreground' ? 0.96 : 0.8);
      img.setData('mapLayer', prop.layer);
      img.setData('propId', prop.id);
      this.environmentProps.push(img);
    }
  }

  private spawnEnemy(): EnemyAI {
    const encounter = this.level.enemyEncounters[Math.min(this.spawnIndex, this.level.enemyEncounters.length - 1)];
    const pos = encounter.position;
    this.currentEnemyEncounter = encounter;
    this.currentEnemyConfig = ENEMY_CONFIG_BY_KIND[encounter.kind];
    this.enemyHitLedger.reset();
    this.spawnIndex += 1;
    if (this.encounterBanner !== undefined) this.showEncounterBanner();
    return new EnemyAI({
      entityId: ENEMY_ID,
      clock: this.clock,
      config: this.currentEnemyConfig,
      los: (from, to) => checkLineOfSight(from, to, this.obstacles),
      initialPosition: { ...pos },
      initialFacing: { x: this.level.playerStart.x - pos.x, y: this.level.playerStart.y - pos.y },
    });
  }

  private respawnPlayer(): void {
    this.weapon.equipStartingWeapon(this.level.startingWeaponId); // warm-respawn 武器状态重置(ADR-004 D19)
    this.player.setPosition({ ...this.level.playerStart });
    this.playerAlive = true;
    this.deathSeq.reset();
    this.impact.reset(); // 清残留墨溅/定格/击退,避免重生后闪一帧旧冲击
    this.playerCycle = 0; // 姿态相位归零 —— 否则重生第一帧接在死亡前的步态上
    this.playerDeathFrames = 0;
    this.playerRig.clearTint();
    this.playerRig.setAlpha(1);
    this.camera.reset();
    this.followProxy.setPosition(this.level.playerStart.x, this.level.playerStart.y);
    this.cameras.main.centerOn(this.level.playerStart.x, this.level.playerStart.y); // 硬切回战场
  }

  update(_time: number, delta: number): void {
    if (this.gamePaused) return;
    const steps = this.clock.advance(delta);
    for (let i = 0; i < steps; i++) {
      if (this.levelComplete) {
        this.impact.step();
        this.skillEffects.step();
        if (this.impactFlashFrames > 0) this.impactFlashFrames -= 1;
        this.combat.resolveFrame();
      } else {
        this.stepLogic();
      }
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
    // 战斗态相机微推近(视野收窄 = 压迫感 + 深度);死亡凝止时不动
    const z = FEEL_CONFIG.depth.zoom;
    const targetZoom = this.combatModeActive ? z.combat : z.explore;
    if (!this.camera.isDeathHold() && Math.abs(this.currentZoom - targetZoom) > 0.0005) {
      this.currentZoom += (targetZoom - this.currentZoom) * z.lerpPerFrame;
      this.cameras.main.setZoom(this.currentZoom);
    }
    // 视差层跟随(远层滚得慢 → 纵深)
    const scrollX = this.cameras.main.scrollX;
    const scrollY = this.cameras.main.scrollY;
    const px = FEEL_CONFIG.depth.parallax;
    // 横向视差保留纵深；远山不跟随纵向滚动，避免落入角色与触控操作区。
    this.parallaxFar.setPosition(scrollX * (1 - px.far), 0);
    this.parallaxMid.setPosition(scrollX * (1 - px.mid), scrollY * (1 - px.mid));
    this.render();
    this.hudElapsedSec += delta / 1000; // 累计场景秒(F2 脉冲时间源,ADR-001 渲染边界)
    this.renderDurabilityHud();
    this.renderImpactFlash();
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

  /** 命中释放帧的全屏月白闪，使用 UI 相机所以不随世界震动。 */
  private renderImpactFlash(): void {
    const g = this.impactFlashGfx;
    g.clear();
    if (this.impactFlashFrames <= 0) return;
    const alpha = this.impactFlashFrames >= 3 ? 0.24 : this.impactFlashFrames === 2 ? 0.16 : 0.08;
    g.fillStyle(0xfff7e8, alpha).fillRect(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);
    g.lineStyle(8, 0xa6231a, alpha * 0.45).strokeRect(4, 4, GAME_CONFIG.width - 8, GAME_CONFIG.height - 8);
  }

  private stepLogic(): void {
    this.skillEffects.step();
    if (this.impactFlashFrames > 0) this.impactFlashFrames -= 1;
    if (this.encounterBannerFrames > 0) this.encounterBannerFrames -= 1;
    const previousPlayerView = this.player.getActionStateView();
    const previousEnemyView = this.enemy.getActionStateView();
    if (!this.clock.isFrozen(PLAYER_ID)) this.player.update();
    this.enemy.update(this.playerView);
    this.impact.step(); // 打击感相位/粒子按逻辑帧推进(绝不用墙钟,ADR-001)
    const playerVelocity = this.player.getVelocity();
    const playerMoving = Math.abs(playerVelocity.x) > 5 || Math.abs(playerVelocity.y) > 5;
    const playerFreezing = this.clock.isFrozen(PLAYER_ID) && this.impact.getPhase(PLAYER_ID) === 'freeze';
    if (this.playerAlive && !playerFreezing) {
      this.playerCycle = advanceAvatarCycle(this.playerCycle, playerMoving);
    }
    this.playerDeathFrames = this.playerAlive ? 0 : this.playerDeathFrames + 1;

    const playerActionView = this.player.getActionStateView();
    const enemyView = this.enemy.getActionStateView();
    if (playerActionView.state === 'Attacking' && playerActionView.phase === 'startup' && playerActionView.framesInPhase === 0) {
      this.playerHitLedger.reset();
    }
    if (enemyView.state === 'Attack' && enemyView.phase === 'startup' && enemyView.framesInPhase === 0) {
      this.enemyHitLedger.reset();
    }
    const enemyMoving = enemyView.state === 'Approach' || enemyView.state === 'Search';
    const enemyFreezing = this.clock.isFrozen(this.enemy.id) && this.impact.getPhase(this.enemy.id) === 'freeze';
    if (this.enemy.isAlive() && !enemyFreezing) {
      this.enemyCycle = advanceAvatarCycle(this.enemyCycle, enemyMoving);
    }
    this.enemyDeathFrames = this.enemy.isAlive() ? 0 : this.enemyDeathFrames + 1;
    if (!this.playerAlive) {
      this.deathSeq.step(); // 死亡四步序列推进
    }

    // 命中检测
    const pPos = this.player.getPosition();
    const ePos = this.enemy.getPosition();
    const currentWeapon = this.weapon.isEmptyHanded() ? null : this.weapon.getCurrentWeapon();
    const playerCanHit = currentWeapon !== null && isTargetInAttackSector(
      pPos,
      this.player.getFacing(),
      ePos,
      currentWeapon.reach,
      ENEMY_RADIUS,
      currentWeapon.attackArcDegrees,
    );
    if (
      this.playerAlive &&
      this.player.isInActiveFrames() &&
      this.enemy.isAlive() &&
      playerCanHit &&
      this.playerHitLedger.registerHit(ENEMY_ID)
    ) {
      this.combat.enqueueHit(PLAYER_ID, ENEMY_ID);
    }
    const enemyCanHit = isTargetInAttackSector(
      ePos,
      this.enemy.getFacing(),
      pPos,
      this.currentEnemyConfig.weaponAttackRange,
      PLAYER_RADIUS,
      this.currentEnemyConfig.weaponAttackArcDegrees,
    );
    if (
      this.enemy.isInActiveFrames() &&
      this.playerAlive &&
      enemyCanHit &&
      this.enemyHitLedger.registerHit(PLAYER_ID)
    ) {
      this.combat.enqueueHit(ENEMY_ID, PLAYER_ID);
    }
    if (
      previousPlayerView.phase === 'active' &&
      playerActionView.phase !== 'active' &&
      !this.playerHitLedger.hasHit(ENEMY_ID)
    ) {
      this.combat.reportAttackWhiffed(PLAYER_ID);
    }
    if (
      previousEnemyView.phase === 'active' &&
      enemyView.phase !== 'active' &&
      !this.enemyHitLedger.hasHit(PLAYER_ID)
    ) {
      this.combat.reportAttackWhiffed(ENEMY_ID);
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

    // 拾取:半径内候选 → PickupTargetTracker 选最近(所见即所拾)。
    const pPosPickup = this.player.getPosition();
    const change = this.pickupTracker.update(pPosPickup, this.pickupField.overlapping(pPosPickup, PICKUP_RADIUS));
    if (change) {
      this.pickupTargetId = change.target?.id ?? null;
    }
    if (this.weapon.isEmptyHanded() && this.pickupTracker.currentTarget !== null) {
      this.collectPickup(this.pickupTracker.currentTarget.id);
    } else {
      const action = this.player.getActionStateView();
      if (
        action.state === 'Pickup' &&
        action.phase === 'active' &&
        action.framesInPhase === 0 &&
        this.pickupTracker.currentTarget !== null
      ) {
        this.collectPickup(this.pickupTracker.currentTarget.id);
      }
    }

    if (this.enemyRespawnTimer > 0 && --this.enemyRespawnTimer === 0) {
      this.enemy = this.spawnEnemy();
    }
  }

  private collectPickup(pickupId: number): void {
    const result = swapWeaponFromPickup(
      this.pickupField,
      this.weapon,
      pickupId,
      this.player.getPosition(),
    );
    if (result === null) return;
    this.pickupTracker.update(
      this.player.getPosition(),
      this.pickupField.overlapping(this.player.getPosition(), PICKUP_RADIUS),
    );
    this.pickupTargetId = this.pickupTracker.currentTarget?.id ?? null;
  }

  private render(): void {
    const g = this.gfx;
    g.clear();
    const ground = this.groundGfx;
    ground.clear();
    const air = this.airGfx;
    air.clear();
    this.paintAtmosphere();

    // 碰撞层仅保留轻量调试轮廓，视觉主体来自分层地图底图。
    for (const o of this.obstacles) {
      g.fillStyle(0x1a1208, 0.06).fillRect(o.x, o.y, o.width, o.height);
      g.lineStyle(2, 0x4a3820, 0.22).strokeRect(o.x, o.y, o.width, o.height);
    }

    for (const prop of this.environmentProps) {
      const layer = prop.getData('mapLayer') as string;
      prop.setDepth((prop.y / WORLD.height) * 10 + (layer === 'foreground' ? 12 : 3));
      if (prop.getData('propId') === 'lamp') {
        ground.fillStyle(this.level.atmosphere.accentColor, 0.075)
          .fillEllipse(prop.x, prop.y + 3, 126, 38);
      }
    }

    // 玩家：方向动作表身体 + 独立武器编舞，不再使用单张 armed 立绘切片纸偶。
    const pPos = this.player.getPosition();
    const px = Phaser.Math.Clamp(pPos.x, PLAYER_RADIUS, WORLD.width - PLAYER_RADIUS);
    const py = Phaser.Math.Clamp(pPos.y, PLAYER_RADIUS, WORLD.height - PLAYER_RADIUS);
    if (px !== pPos.x || py !== pPos.y) this.player.setPosition({ x: px, y: py });
    const pView = this.player.getActionStateView();
    const pf = this.player.getFacing();
    const pMotion: MotionKey = this.playerAlive ? selectMotion(pView) : 'death';
    const pFreezing = this.clock.isFrozen(PLAYER_ID) && this.impact.getPhase(PLAYER_ID) === 'freeze';
    const pKnock = this.impact.getKnockback(PLAYER_ID);
    const playerReach = this.weapon.isEmptyHanded() ? 50 : this.weapon.getCurrentWeapon().reach;
    const pDecal = this.decals.solvePlayer(PLAYER_ID, { x: px, y: py }, pf, pView, playerReach);
    if (pDecal !== null) this.drawFan(ground, pDecal, pView.framesInPhase);

    this.playerRig.setWeaponVisible(this.playerAlive && !this.weapon.isEmptyHanded());
    if (!this.weapon.isEmptyHanded()) this.playerRig.setWeaponTexture(`wpn_${this.weapon.getCurrentWeapon().id}`);
    const pVisual = this.playerRig.render({
      position: { x: px + pKnock.x, y: py + pKnock.y },
      facing: pf,
      motion: pMotion,
      phase: pView.phase,
      framesInPhase: pView.framesInPhase,
      phaseFrameCount: pView.phaseFrameCount,
      cyclePhase: this.playerCycle,
      deathFrames: this.playerDeathFrames,
      frozen: pFreezing,
    });

    if (pFreezing) {
      this.playerRig.setTint(this.impact.isFlashOn(PLAYER_ID) ? 0xffffff : 0xff9d8f);
      this.playerRig.setAlpha(1);
      this.drawShockRing(air, pVisual.x, pVisual.y, this.impact.getShockRingProgress(PLAYER_ID));
    } else if (!this.playerAlive) {
      this.playerRig.setTint(0xe9edee);
      this.playerRig.setAlpha(Math.max(0.08, 1 - this.deathSeq.getWhiteFade() * 0.9));
    } else if (pView.state === 'Blocking' || pView.state === 'Parrying') {
      this.playerRig.setTint(0xcce3df);
      this.playerRig.setAlpha(1);
    } else if (pView.state === 'Dodging') {
      this.playerRig.clearTint();
      this.playerRig.setAlpha(this.player.is_invincible() ? 0.72 : 0.9);
    } else if (pMotion === 'attack' || pMotion === 'heavy' || pMotion === 'dash') {
      this.playerRig.setTint(pView.phase === 'active' ? 0xfff0cf : 0xffffff);
      this.playerRig.setAlpha(1);
    } else {
      this.playerRig.clearTint();
      this.playerRig.setAlpha(1);
    }

    const pShadow = this.shadow.solve(pVisual.x, py, this.playerRig.displayWidth, Math.abs(pVisual.pose.liftPx), this.playerAlive ? 1 : 0.7);
    ground.fillStyle(this.shadow.color, pShadow.alpha)
      .fillEllipse(pShadow.x, pShadow.y, pShadow.radiusX * 2, pShadow.radiusY * 2);
    this.playerRig.setDepth(10 + py / WORLD.height);
    if (!pFreezing) this.drawFighterActionFx(ground, air, pVisual.x, pVisual.y, pf, pView, pMotion, playerReach, false);

    // 敌人复用同一合格动作骨架，以朱砂阵营色和敌对刀光区分。
    const ePos = this.enemy.getPosition();
    const eView = this.enemy.getActionStateView();
    const ef = this.enemy.getFacing();
    const eMotion = selectMotion(eView);
    if (this.enemy.isAlive()) {
      const eDecal = this.decals.solveEnemy(this.enemy.id, ePos, ef, eView, this.currentEnemyConfig.weaponAttackRange);
      if (eDecal !== null) this.drawFan(ground, eDecal, eView.framesInPhase);
    }
    const eKnock = this.impact.getKnockback(this.enemy.id);
    const eFreezing = this.clock.isFrozen(this.enemy.id) && this.impact.getPhase(this.enemy.id) === 'freeze';
    const enemyPresentation = ENEMY_ARCHETYPE_PRESENTATION[this.currentEnemyEncounter.kind];
    this.enemyRig.setWeaponTexture(`wpn_${this.currentEnemyConfig.weaponId}`);
    this.enemyRig.container.setScale(enemyPresentation.scale);
    this.enemyRig.setWeaponVisible(this.enemy.isAlive());
    const eVisual = this.enemyRig.render({
      position: { x: ePos.x + eKnock.x, y: ePos.y + eKnock.y },
      facing: ef,
      motion: eMotion,
      phase: eView.phase,
      framesInPhase: eView.framesInPhase,
      phaseFrameCount: eView.phaseFrameCount,
      cyclePhase: this.enemyCycle,
      deathFrames: this.enemyDeathFrames,
      frozen: eFreezing,
    });
    if (eFreezing) {
      this.enemyRig.setTint(this.impact.isFlashOn(this.enemy.id) ? 0xffffff : 0xff8e7d);
      this.drawShockRing(air, eVisual.x, eVisual.y, this.impact.getShockRingProgress(this.enemy.id));
    } else {
      this.enemyRig.setTint(enemyPresentation.tint);
    }
    const eShadow = this.shadow.solve(eVisual.x, ePos.y, this.enemyRig.displayWidth, Math.abs(eVisual.pose.liftPx), this.enemy.isAlive() ? 1 : 0.6);
    ground.fillStyle(this.shadow.color, eShadow.alpha * (this.enemy.isAlive() ? 1 : 0.4))
      .fillEllipse(eShadow.x, eShadow.y, eShadow.radiusX * 2, eShadow.radiusY * 2);
    this.enemyRig.setDepth(10 + ePos.y / WORLD.height);
    this.enemyRig.setAlpha(this.enemy.isAlive() ? 1 : 0.15);
    if (!eFreezing && this.enemy.isAlive()) {
      this.drawFighterActionFx(ground, air, eVisual.x, eVisual.y, ef, eView, eMotion, this.currentEnemyConfig.weaponAttackRange, true);
    }

    this.drawSkillBursts(air);

    // 墨溅 + 切割闪线(释放帧爆发,空中层)
    this.drawBurst(air);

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
        this.uiCamera.ignore(spr);
        this.pickupSprites.set(pk.id, spr);
      }
      const spr = this.pickupSprites.get(pk.id)!;
      const isTarget = pk.id === this.pickupTargetId;
      spr.setPosition(pk.position.x, pk.position.y)
         .setAlpha(isTarget ? 1 : 0.65)
         .setScale(this.weaponBaseScale * (isTarget ? 1.35 : 1.0));
      // 地上武器也要有影 —— 否则读作"浮在空中的图标"而非"掉在地上的刀"
      const wShadow = this.shadow.solve(pk.position.x, pk.position.y + 6, spr.displayWidth, 0, 0.85);
      ground.fillStyle(this.shadow.color, wShadow.alpha * 0.7)
        .fillEllipse(wShadow.x, wShadow.y, wShadow.radiusX * 2, wShadow.radiusY * 2);
    }
    // 拾取提示(浮于目标上方;空手时提示抢刀)
    const target = this.pickupTargetId !== null ? this.pickupField.get(this.pickupTargetId) : undefined;
    if (target !== undefined) {
      const name = WEAPON_REGISTRY[target.weaponId]?.displayName ?? target.weaponId;
      const glyph = this.inputDevice.getBinding('Pickup').key; // 设备字形(ADR-006 D31,绝不硬编码)
      const verb = this.weapon.isEmptyHanded() ? '拾' : '换';
      this.pickupPrompt.setText(`[${glyph}] ${verb} ${name}`).setPosition(target.position.x, target.position.y - 22).setVisible(true);
    } else {
      this.pickupPrompt.setVisible(false);
    }

    const durability = this.weapon.getCurrentDurability();
    if (this.weapon.isEmptyHanded() || durability === null) {
      this.hud.setText('空手 · 夺刃');
    } else {
      const weapon = this.weapon.getCurrentWeapon();
      this.hud.setText(`${weapon.icon} ${weapon.displayName} · ${durability.current}/${durability.max}`);
    }
    this.renderEnemyIntentHud(eView);
    this.renderEncounterBanner();
  }

  private renderEnemyIntentHud(view: ReturnType<EnemyAI['getActionStateView']>): void {
    const model = solveEnemyIntent(view);
    const presentation = ENEMY_ARCHETYPE_PRESENTATION[this.currentEnemyEncounter.kind];
    const name = this.currentEnemyEncounter.label ?? presentation.displayName;
    this.enemyHud.setText(`${presentation.intentLabel}  ${name} · ${model.status}`);

    const g = this.enemyIntentGfx;
    const ui = HUD_CONFIG.battle;
    const colors = ui.colors;
    const cx = GAME_CONFIG.width / 2;
    const y = ui.enemyIntentY + 30;
    const half = ui.enemyIntentWidth / 2;
    const color = model.danger === 'active'
      ? colors.paper
      : model.danger === 'warning'
        ? colors.cinnabar
        : model.danger === 'recovery'
          ? colors.gold
          : colors.faded;
    g.clear();
    g.lineStyle(2, colors.soot, 0.72).lineBetween(cx - half, y, cx + half, y);
    if (model.progress > 0) {
      const end = cx - half + ui.enemyIntentWidth * model.progress;
      g.lineStyle(ui.enemyIntentStrokePx, color, model.danger === 'quiet' ? 0.48 : 0.9)
        .lineBetween(cx - half, y, end, y);
      g.lineStyle(2, colors.paper, 0.7).lineBetween(cx - half, y - 2, end, y - 2);
      if (model.danger === 'active') {
        g.fillStyle(colors.cinnabar, 0.92).fillCircle(end, y, 8);
      }
    }

    if (this.enemy.isAlive()) {
      const worldView = this.cameras.main.worldView;
      const indicator = solveOffscreenIndicator(
        this.enemy.getPosition(),
        { x: worldView.x, y: worldView.y, width: worldView.width, height: worldView.height },
        { width: GAME_CONFIG.width, height: GAME_CONFIG.height },
        ui.enemyIndicatorPaddingPx,
      );
      if (indicator !== null) {
        const size = ui.enemyIndicatorSizePx;
        const bx = indicator.x - Math.cos(indicator.angle) * size;
        const by = indicator.y - Math.sin(indicator.angle) * size;
        const px = -Math.sin(indicator.angle) * size * 0.62;
        const py = Math.cos(indicator.angle) * size * 0.62;
        g.fillStyle(this.level.atmosphere.accentColor, 0.9);
        g.fillTriangle(indicator.x, indicator.y, bx + px, by + py, bx - px, by - py);
        g.lineStyle(2, colors.paper, 0.68).strokeCircle(indicator.x, indicator.y, size + 7);
      }
    }
  }

  private showEncounterBanner(): void {
    const presentation = ENEMY_ARCHETYPE_PRESENTATION[this.currentEnemyEncounter.kind];
    const name = this.currentEnemyEncounter.label ?? presentation.displayName;
    const rank = this.currentEnemyEncounter.kind === 'boss' ? '决战' : this.currentEnemyEncounter.kind === 'elite' ? '强敌' : '来敌';
    this.encounterBanner.setText(`${rank} · ${name}`);
    this.encounterBannerFrames = HUD_CONFIG.battle.encounterBannerFrames;
  }

  private renderEncounterBanner(): void {
    if (this.encounterBannerFrames <= 0) {
      this.encounterBanner.setAlpha(0);
      return;
    }
    const total = HUD_CONFIG.battle.encounterBannerFrames;
    const elapsed = total - this.encounterBannerFrames;
    const fadeIn = Math.min(1, elapsed / 10);
    const fadeOut = Math.min(1, this.encounterBannerFrames / 18);
    this.encounterBanner.setAlpha(fadeIn * fadeOut);
  }

  private updateObjectiveHud(): void {
    const remaining = Math.max(0, this.level.enemyEncounters.length - this.defeatedEnemies);
    this.objectiveHud?.setText(`${this.level.objective}　余 ${remaining}`);
  }

  private drawFighterActionFx(
    ground: Phaser.GameObjects.Graphics,
    air: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    facing: Vec2,
    view: AnimView,
    motion: MotionKey,
    reach: number,
    hostile: boolean,
  ): void {
    const cfg = FEEL_CONFIG.skillFx;
    const length = Math.hypot(facing.x, facing.y) || 1;
    const fx = facing.x / length;
    const fy = facing.y / length;
    const angle = Math.atan2(fy, fx);
    const t = view.phaseFrameCount > 0
      ? Phaser.Math.Clamp(view.framesInPhase / view.phaseFrameCount, 0, 1)
      : 0;
    const attacking = motion === 'attack' || motion === 'heavy' || motion === 'dash';

    if (attacking && view.phase === 'startup') {
      const color = hostile ? cfg.charge.enemyColor : cfg.charge.color;
      const handX = x + fx * 24;
      const handY = y + fy * 18 - 42;
      for (let i = 0; i < cfg.charge.rings; i++) {
        const stagger = i / cfg.charge.rings;
        const radius = cfg.charge.maxRadiusPx * (1 - t) * (1 - stagger * 0.2) + 4;
        air.lineStyle(2 + (motion === 'heavy' ? 1 : 0), color, (0.18 + t * 0.45) * (1 - stagger * 0.2));
        air.strokeCircle(handX, handY, radius);
      }
      const pull = motion === 'heavy' ? 48 : 32;
      for (let i = -1; i <= 1; i++) {
        const sideX = -fy * i * 10;
        const sideY = fx * i * 10;
        air.lineStyle(2, color, 0.18 + t * 0.3);
        air.lineBetween(x - fx * pull + sideX, y - fy * pull + sideY - 26, x - fx * 8 + sideX, y - fy * 8 + sideY - 34);
      }
      if (motion === 'heavy') {
        ground.lineStyle(3, 0xa6231a, 0.18 + t * 0.25).strokeCircle(x, y + 4, 26 + t * 18);
      }
      return;
    }

    if (attacking && view.phase === 'active') {
      const slash = hostile ? cfg.slash.hostile : motion === 'heavy' ? cfg.slash.heavy : cfg.slash.light;
      const half = Phaser.Math.DegToRad(slash.halfAngleDeg);
      const start = angle - half;
      const end = start + half * 2 * Phaser.Math.Clamp(t + 0.16, 0, 1);
      const radius = reach * slash.radiusScale;
      const bodyColor = hostile ? cfg.slash.enemyColor : cfg.slash.paperColor;

      this.strokeArc(air, x, y - 18, radius, start, end, slash.underWidthPx, cfg.slash.inkColor, 0.72);
      this.strokeArc(air, x, y - 18, radius * 0.96, start, end, slash.bodyWidthPx, bodyColor, 0.9 - t * 0.32);
      this.strokeArc(air, x, y - 18, radius * 0.91, start, end, slash.coreWidthPx, cfg.slash.coreColor, 0.92 - t * 0.4);
      air.fillStyle(cfg.slash.coreColor, 0.8 - t * 0.35)
        .fillCircle(x + Math.cos(end) * radius, y - 18 + Math.sin(end) * radius, motion === 'heavy' ? 8 : 5);

      const speedLength = motion === 'heavy' ? 86 : motion === 'dash' ? 110 : 62;
      for (let i = -2; i <= 2; i++) {
        const side = i * 11;
        const sx = x - fx * speedLength - fy * side;
        const sy = y - fy * speedLength + fx * side - 20;
        air.lineStyle(i === 0 ? 4 : 2, bodyColor, 0.42 - Math.abs(i) * 0.05);
        air.lineBetween(sx, sy, x - fx * 18 - fy * side * 0.3, y - fy * 18 + fx * side * 0.3 - 20);
      }

      if (motion === 'heavy' && t > 0.28) {
        const crackT = (t - 0.28) / 0.72;
        for (let i = 0; i < 5; i++) {
          const crackAngle = angle + Math.PI + (i - 2) * 0.38;
          const lengthPx = (22 + i * 5) * crackT;
          ground.lineStyle(i === 2 ? 4 : 2, 0x241711, 0.62 * (1 - t * 0.35));
          ground.lineBetween(x, y + 3, x + Math.cos(crackAngle) * lengthPx, y + 3 + Math.sin(crackAngle) * lengthPx * 0.45);
        }
      }
      return;
    }

    if (motion === 'dodge') {
      const u = actionTimeline(view.phase, t);
      const wave = Math.sin(Math.PI * u);
      for (let i = 0; i < cfg.dodge.smokePuffs; i++) {
        const k = (i + 1) / cfg.dodge.smokePuffs;
        const px = x - fx * cfg.dodge.spacingPx * (i + 1);
        const py = y - fy * cfg.dodge.spacingPx * (i + 1) + Math.sin(i * 2.1) * 7;
        ground.fillStyle(cfg.dodge.color, wave * (0.26 - k * 0.035));
        ground.fillCircle(px, py, cfg.dodge.maxRadiusPx * wave * (1 - k * 0.35));
      }
      return;
    }

    if (motion === 'block' || motion === 'parry') {
      const half = Phaser.Math.DegToRad(cfg.guard.arcDeg / 2);
      const cx = x + fx * 18;
      const cy = y + fy * 16 - 34;
      this.strokeArc(air, cx, cy, cfg.guard.radiusPx, angle - half, angle + half, cfg.guard.widthPx + 6, 0x17201f, 0.5);
      this.strokeArc(air, cx, cy, cfg.guard.radiusPx, angle - half, angle + half, cfg.guard.widthPx, cfg.guard.color, 0.78);
    }
  }

  private strokeArc(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    radius: number,
    start: number,
    end: number,
    width: number,
    color: number,
    alpha: number,
  ): void {
    g.lineStyle(width, color, alpha);
    g.beginPath();
    g.arc(x, y, radius, start, end, false);
    g.strokePath();
  }

  private drawSkillBursts(g: Phaser.GameObjects.Graphics): void {
    const cfg = FEEL_CONFIG.skillFx.burst;
    for (const burst of this.skillEffects.getBursts()) {
      const progress = 1 - burst.life / burst.maxLife;
      const fade = 1 - progress;
      const radiusMax = burst.kind === 'parry' ? cfg.parryRadiusPx : cfg.blockRadiusPx;
      const color = burst.kind === 'parry' ? cfg.parryColor : cfg.blockColor;
      const radius = radiusMax * (0.25 + progress * 0.75);
      g.lineStyle(burst.kind === 'parry' ? 6 : 4, color, fade * 0.9).strokeCircle(burst.position.x, burst.position.y - 28, radius);
      const base = Math.atan2(burst.facing.y, burst.facing.x);
      const rayCount = burst.kind === 'parry' ? cfg.rayCount : Math.floor(cfg.rayCount / 2);
      for (let i = 0; i < rayCount; i++) {
        const a = base + (Math.PI * 2 * i) / rayCount + progress * 0.18;
        const inner = radius * 0.64;
        const outer = radius * (1 + 0.42 * fade);
        g.lineStyle(i % 2 === 0 ? 3 : 2, color, fade * 0.72);
        g.lineBetween(
          burst.position.x + Math.cos(a) * inner,
          burst.position.y - 28 + Math.sin(a) * inner,
          burst.position.x + Math.cos(a) * outer,
          burst.position.y - 28 + Math.sin(a) * outer,
        );
      }
    }
  }

  private createPauseButton(): Phaser.GameObjects.Container {
    const cfg = HUD_CONFIG.battle.pauseButton;
    const ring = this.add.circle(0, 0, cfg.radius, HUD_CONFIG.battle.colors.ink, 0.64)
      .setStrokeStyle(1, HUD_CONFIG.battle.colors.paper, 0.68)
      .setInteractive({ useHandCursor: true });
    const icon = this.add.text(0, -1, 'Ⅱ', {
      fontFamily: 'serif',
      fontSize: '18px',
      color: '#E7DFCC',
    }).setOrigin(0.5);
    const button = this.add.container(cfg.x, cfg.y, [ring, icon]).setDepth(2100);
    ring.on('pointerover', () => ring.setStrokeStyle(2, HUD_CONFIG.battle.colors.cinnabar, 0.95));
    ring.on('pointerout', () => ring.setStrokeStyle(1, HUD_CONFIG.battle.colors.paper, 0.68));
    ring.on('pointerdown', () => this.togglePause());
    return button;
  }

  private createPauseOverlay(): Phaser.GameObjects.Container {
    const { width, height } = GAME_CONFIG;
    const cfg = HUD_CONFIG.battle.pausePanel;
    const colors = HUD_CONFIG.battle.colors;
    const backdrop = this.add.rectangle(-width / 2, -height / 2, width, height, 0x090806, 0.8)
      .setOrigin(0)
      .setInteractive();
    const panel = this.add.graphics();
    panel.fillStyle(colors.paper, 0.97).fillRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height);
    panel.lineStyle(2, colors.cinnabar, 0.7).strokeRect(-cfg.width / 2, -cfg.height / 2, cfg.width, cfg.height);
    panel.lineStyle(1, colors.faded, 0.42).lineBetween(-220, -92, 220, -92);
    const seal = this.add.text(-245, -156, '止', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '25px',
      color: '#E7DFCC',
      backgroundColor: '#A6231A',
      padding: { x: 9, y: 6 },
    }).setOrigin(0.5);
    const title = this.add.text(0, -146, '风止于刃前', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '34px',
      color: '#1B1712',
    }).setOrigin(0.5);
    const chapter = this.add.text(0, -62, `${this.level.chapterLabel} · ${this.level.title}`, {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '18px',
      color: '#6E655A',
    }).setOrigin(0.5);
    const resume = this.createVictoryButton('继续战斗', 0, 8, true, () => this.togglePause());
    const restart = this.createVictoryButton('重开本章', 0, 72, false, () => {
      this.scene.start('BattleScene', { levelId: this.level.id });
    });
    const chapters = this.createVictoryButton('章节选择', 0, 136, false, () => {
      this.scene.start('ChapterSelectScene', { selectedLevelId: this.level.id });
    });
    return this.add.container(width / 2, height / 2, [backdrop, panel, seal, title, chapter, resume, restart, chapters])
      .setDepth(2200)
      .setVisible(false);
  }

  private togglePause(): void {
    if (this.gamePaused) {
      this.sceneFlow.resumeFromPause();
      this.gamePaused = false;
      this.pauseOverlay.setVisible(false);
      this.pauseButton.setVisible(true);
      this.controls.setVisible(true);
      this.controls.setTouchUiVisible(this.inputDevice.getActiveDevice().kind === 'touch');
      this.setBattleMusicVolume(AUDIO_CONFIG.battleMusic.volume);
      return;
    }
    this.sceneFlow.pause();
    this.gamePaused = true;
    this.controls.setVisible(false);
    this.pauseButton.setVisible(false);
    this.pauseOverlay.setVisible(true);
    this.setBattleMusicVolume(AUDIO_CONFIG.battleMusic.pausedVolume);
  }

  private showDeathBeat(): void {
    this.deathText.setVisible(true).setAlpha(0).setScale(0.82);
    this.tweens.add({
      targets: this.deathText,
      alpha: { from: 0, to: 0.94 },
      scale: { from: 0.82, to: 1 },
      duration: 180,
      ease: 'Cubic.easeOut',
      yoyo: true,
      hold: 120,
    });
  }

  private startBattleMusic(): void {
    if (!this.cache.audio.exists('music_battle_ink')) return;
    this.battleMusic = this.sound.add('music_battle_ink', {
      loop: true,
      volume: AUDIO_CONFIG.battleMusic.volume,
    });
    const play = (): void => {
      if (this.scene.isActive() && this.battleMusic !== null && !this.battleMusic.isPlaying) {
        this.battleMusic.play();
      }
    };
    if (this.sound.locked) this.sound.once('unlocked', play);
    else play();
  }

  private setBattleMusicVolume(volume: number): void {
    const sound = this.battleMusic as (Phaser.Sound.BaseSound & { setVolume?: (value: number) => unknown }) | null;
    sound?.setVolume?.(volume);
  }

  private playCombatSfx(kind: keyof typeof AUDIO_CONFIG.combatSfx & string): void {
    if (kind === 'volume') return;
    const context = (this.sound as unknown as { context?: AudioContext }).context;
    if (context === undefined || context.state !== 'running') return;
    const spec = AUDIO_CONFIG.combatSfx[kind];
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = spec.wave;
    oscillator.frequency.setValueAtTime(spec.startHz, now);
    oscillator.frequency.exponentialRampToValueAtTime(spec.endHz, now + spec.durationSec);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(AUDIO_CONFIG.combatSfx.volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + spec.durationSec);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + spec.durationSec + 0.01);
  }

  private onShutdown(): void {
    this.input.keyboard?.off('keydown-ESC', this.onEscape);
    this.sceneFlow.shutdown();
    this.battleMusic?.stop();
    this.battleMusic?.destroy();
    this.battleMusic = null;
  }

  private showVictoryOverlay(): void {
    if (this.victoryOverlay !== null || !this.scene.isActive()) return;

    this.player.suspend();
    this.controls.setVisible(false);
    this.pickupPrompt.setVisible(false);
    const { width, height } = GAME_CONFIG;
    const next = getNextLevel(this.level.id);
    const backdrop = this.add.rectangle(0, 0, width, height, 0x0b0907, 0.76).setOrigin(0);
    const panel = this.add.graphics();
    panel.fillStyle(0xe7dfcc, 0.96).fillRect(-370, -170, 740, 340);
    panel.lineStyle(2, 0xa6231a, 0.72).strokeRect(-370, -170, 740, 340);
    panel.lineStyle(1, 0x6e655a, 0.42).lineBetween(-280, -45, 280, -45);
    const seal = this.add.text(-300, -122, '胜', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '28px',
      color: '#E7DFCC',
      backgroundColor: '#A6231A',
      padding: { x: 10, y: 7 },
    }).setOrigin(0.5);
    const heading = this.add.text(0, -108, `${this.level.chapterLabel} · ${this.level.title}`, {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '38px',
      color: '#1B1712',
    }).setOrigin(0.5);
    const result = this.add.text(0, -18, `本章已过　斩敌 ${this.defeatedEnemies}`, {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '20px',
      color: '#6E655A',
    }).setOrigin(0.5);

    const overlay = this.add.container(width / 2, height / 2, [backdrop, panel, seal, heading, result]);
    backdrop.setPosition(-width / 2, -height / 2);
    overlay.setDepth(2200).setAlpha(0);
    this.victoryOverlay = overlay;
    this.cameras.main.ignore(overlay);

    const goToChapters = (): void => {
      this.scene.start('ChapterSelectScene', { selectedLevelId: next?.id ?? this.level.id });
    };
    const goForward = (): void => {
      if (next === null) {
        goToChapters();
      } else {
        this.scene.start('PreloadScene', { levelId: next.id });
      }
    };
    const primary = this.createVictoryButton(next === null ? '返回卷宗' : `下一章 · ${next.title}`, 0, 78, true, goForward);
    const secondary = this.createVictoryButton('章节选择', 0, 140, false, goToChapters);
    overlay.add([primary, secondary]);

    this.input.keyboard?.once('keydown-ENTER', goForward);
    this.input.keyboard?.once('keydown-ESC', goToChapters);
    this.tweens.add({ targets: overlay, alpha: 1, duration: 360, ease: 'Sine.easeOut' });
  }

  private createVictoryButton(
    label: string,
    x: number,
    y: number,
    primary: boolean,
    action: () => void,
  ): Phaser.GameObjects.Container {
    const bg = this.add.rectangle(x, y, 260, 46, primary ? 0xa6231a : 0x302820, primary ? 0.92 : 0.08)
      .setStrokeStyle(1, primary ? 0xa6231a : 0x6e655a, 0.75)
      .setInteractive({ useHandCursor: true });
    const text = this.add.text(x, y, label, {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '19px',
      color: primary ? '#E7DFCC' : '#302820',
    }).setOrigin(0.5);
    const button = this.add.container(0, 0, [bg, text]);
    bg.on('pointerover', () => bg.setFillStyle(0x9e6b3c, primary ? 1 : 0.22));
    bg.on('pointerout', () => bg.setFillStyle(primary ? 0xa6231a : 0x302820, primary ? 0.92 : 0.08));
    bg.on('pointerdown', action);
    return button;
  }

  /**
   * 画一枚地面动作指示扇形(贴地层)。
   * 填充随充能增长 + 描边始终可见 + imminent 期闪烁 —— 三者合起来给出「方向 / 范围 / 剩余时间」。
   */
  private drawFan(g: Phaser.GameObjects.Graphics, decal: TelegraphDecal, framesInPhase: number): void {
    const half = this.decals.getHalfAngleRad();
    const color = this.decals.color(decal);
    const fillA = this.decals.fillAlpha(decal);
    const strokeA = this.decals.strokeAlpha(decal, framesInPhase);
    const a0 = decal.facingAngle - half;
    const a1 = decal.facingAngle + half;

    // 充能填充:半径按 fill 生长(危险区从脚下"长"向玩家)
    if (fillA > 0.001) {
      const r = decal.radius * (decal.hostile ? decal.fill : 1);
      g.fillStyle(color, fillA);
      g.beginPath();
      g.moveTo(decal.x, decal.y);
      g.arc(decal.x, decal.y, r, a0, a1, false);
      g.closePath();
      g.fillPath();
    }
    // 轮廓:全尺寸,提前告知最终范围
    g.lineStyle(FEEL_CONFIG.telegraph.strokeWidthPx, color, strokeA);
    g.beginPath();
    g.moveTo(decal.x, decal.y);
    g.arc(decal.x, decal.y, decal.radius, a0, a1, false);
    g.closePath();
    g.strokePath();
  }

  /** 冻结期径向压缩环(空中层):释放帧到达最大半径 —— 视觉上的"憋劲"。 */
  private drawShockRing(g: Phaser.GameObjects.Graphics, x: number, y: number, progress: number | null): void {
    if (progress === null) {
      return;
    }
    const r = FEEL_CONFIG.impact.shockRing;
    g.lineStyle(r.widthPx * (1 - progress * 0.5), r.color, 0.85 * (1 - progress * 0.35));
    g.strokeCircle(x, y, r.maxRadiusPx * progress);
  }

  /** 墨溅 + 切割闪线(释放帧起的爆发窗,空中层)。 */
  private drawBurst(g: Phaser.GameObjects.Graphics): void {
    const sp = FEEL_CONFIG.impact.splatter;
    for (const p of this.impact.getSplatters()) {
      const t = p.life / p.maxLife;
      g.fillStyle(sp.color, 0.9 * t);
      g.fillCircle(p.x, p.y, p.radius * (0.4 + 0.6 * t));
    }
    const fl = FEEL_CONFIG.impact.slashFlash;
    for (const f of this.impact.getFlashes()) {
      const t = f.life / f.maxLife;
      const hx = (Math.cos(f.angle) * fl.lengthPx) / 2;
      const hy = (Math.sin(f.angle) * fl.lengthPx) / 2;
      g.lineStyle(fl.widthPx * t, fl.color, t);
      g.lineBetween(f.x - hx, f.y - hy, f.x + hx, f.y + hy);
    }
  }
}
