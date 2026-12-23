import Phaser from 'phaser';
import type { Vec2 } from '@/gameplay/collision/types';
import { GAME_CONFIG } from '@/config/game-config';
import { AUDIO_CONFIG, CHAPTER_AUDIO_THEMES } from '@/config/audio-config';
import { ANIMATION_CONFIG } from '@/config/animation-config';
import { TOUCH_CONFIG } from '@/config/touch-config';
import { WEAPON_REGISTRY } from '@/config/weapon-config';
import { CARD_SCHOOLS } from '@/config/card-config';
import { CAMPAIGN_CHAPTER_CATALOG } from '@/config/campaign-chapters';
import { getCampaignBossVisual, type CampaignBossVisual } from '@/config/campaign-boss-visuals';
import { CAMPAIGN_STORY_SLICES, getCampaignStorySlice } from '@/config/campaign-story-slices';
import { BattleAudio } from './components/battle-audio';
import { commonAssets } from '@/data/common';
import { FrameClock } from '@/core/frame-clock';
import { EventBus } from '@/core/event-bus';
import { InputBuffer } from '@/gameplay/input/input-buffer';
import { KeyboardEventGate } from '@/gameplay/input/keyboard-event-gate';
import { TouchControls } from '@/gameplay/input/touch-controls';
import { PlayerController } from '@/gameplay/player/player-controller';
import { WeaponManager } from '@/gameplay/weapon/weapon-manager';
import { CombatSystem } from '@/gameplay/combat/combat-system';
import type { CombatantView, CombatEvents } from '@/gameplay/combat/types';
import { EnemyAI } from '@/gameplay/ai/enemy-ai';
import type { EnemyConfig } from '@/gameplay/ai/types';
import { makeMoveResolver } from '@/gameplay/collision/move-resolver';
import { checkLineOfSight } from '@/gameplay/collision/line-of-sight';
import { isTargetInAttackSector } from '@/gameplay/collision/attack-sector';
import { HitLedger } from '@/gameplay/collision/hit-ledger';
import { HazardField } from '@/gameplay/environment/hazard-field';
import { CameraController } from '@/gameplay/camera/camera-controller';
import { FighterAvatar } from '@/gameplay/animation/fighter-avatar';
import { advanceAvatarCycle } from '@/gameplay/animation/action-choreography';
import { selectMotion, type AnimView, type MotionKey } from '@/gameplay/animation/animation-selector';
import {
  CampaignCardRun,
  CampaignSecretJournal,
  type CampaignCardRunState,
  type CampaignSecretState,
} from '@/gameplay/cards/campaign-card-run';
import {
  CampaignEncounterRuntime,
  solveCurtainHemState,
  solveDropBoardState,
  solveGridStepState,
  solveTideState,
  solveTrailDangerState,
  solveWindState,
  validateStorySliceSpec,
  type CampaignStoryRetrySnapshot,
  type CampaignStorySliceSpec,
} from '@/gameplay/level/campaign-encounter-runtime';
import { CampaignFinalBossController } from '@/gameplay/level/campaign-final-boss';
import { CampaignMapRenderer } from '@/gameplay/level/campaign-map-renderer';
import { aabbOverlap } from '@/gameplay/collision/overlap';
import { getGameSession } from '@/gameplay/level/game-session';

const PAPER = 0xe7dfcc;
const INK = 0x1b1712;
const PALE = 0x6e655a;
const OCHRE = 0x9e6b3c;
const CINNABAR = 0xa6231a;
const FONT = '"STKaiti", "KaiTi", "SimSun", serif';
const WEAPON_IDS = ['long_saber', 'short_knife', 'dual_blades', 'spear', 'heavy_saber'] as const;
const PLAYER_ID = 1;
const ENEMY_ID = 2;
const ENEMY_RADIUS = 20;

type StoryPanel = 'intro' | 'outcome' | 'pause' | 'death' | 'victory' | 'cards' | 'journal' | 'secret';

interface StorySceneData {
  chapterId?: string;
  carriedEndCardId?: string;
  retry?: CampaignStoryRetrySnapshot;
  cards?: CampaignCardRunState;
  secrets?: CampaignSecretState;
}

/**
 * 《血夜》四 Boss 2D 竖切场景（DEV 入口 `?campaignStory=1`）。
 *
 * 运行于独立灰盒坐标 `blood-night-graybox-v1`，集成 B01–B05 遭遇状态机、
 * C01 心诀三选一/套装组合/彩蛋换签及 C02 V2 独立存档进度。
 * 明确不替代 M04 正式 32 瓦片地图生产验收，也不改写旧版 24 场入口或 V1 存档。
 */
export class CampaignStoryScene extends Phaser.Scene {
  private spec: CampaignStorySliceSpec = getCampaignStorySlice('blood-night');
  private chapterId = 'blood-night';
  private runtime!: CampaignEncounterRuntime;
  private cardRun!: CampaignCardRun;
  private secretJournal!: CampaignSecretJournal;
  private clock!: FrameClock;
  private bus!: EventBus<CombatEvents>;
  private buffer!: InputBuffer;
  private controls!: TouchControls;
  private weapon!: WeaponManager;
  private player!: PlayerController;
  private combat!: CombatSystem;
  private cam!: CameraController;
  private uiCamera!: Phaser.Cameras.Scene2D.Camera;
  private readonly enterGate = new KeyboardEventGate();

  private activeEnemy: EnemyAI | null = null;
  private activeEnemyConfig: EnemyConfig | null = null;
  private activeEnemyAvatar: FighterAvatar | null = null;
  private activeEnemyVisual: CampaignBossVisual | null = null;
  private readonly enemyDecorations: Phaser.GameObjects.GameObject[] = [];
  private activeHazards = new HazardField([]);
  private finalBoss: CampaignFinalBossController | null = null;
  private mapRenderer: CampaignMapRenderer | null = null;
  private audio!: BattleAudio;
  private playerAvatar!: FighterAvatar;
  private playerView!: CombatantView;
  private playerAlive = true;
  private playerCycle = 0;
  private enemyCycle = 0;
  private playerDeathFrames = 0;
  private enemyDeathFrames = 0;
  private readonly playerHitLedger = new HitLedger();
  private readonly enemyHitLedger = new HitLedger();
  private prevPlayerActive = false;
  private prevEnemyActive = false;

  private panel: StoryPanel | null = null;
  private hintText = '';
  private hintFrames = 0;
  private ready = false;
  private followProxy!: Phaser.GameObjects.Rectangle;

  private worldGfx!: Phaser.GameObjects.Graphics;
  private dynamicGfx!: Phaser.GameObjects.Graphics;
  private telegraphGfx!: Phaser.GameObjects.Graphics;
  private readonly worldObjects: Phaser.GameObjects.GameObject[] = [];
  private readonly uiObjects: Phaser.GameObjects.GameObject[] = [];
  private readonly npcSprites = new Map<string, { sprite: Phaser.GameObjects.Sprite; label: Phaser.GameObjects.Text }>();
  private readonly secretLabels = new Map<string, Phaser.GameObjects.Text>();

  private topHud!: Phaser.GameObjects.Text;
  private objectiveHud!: Phaser.GameObjects.Text;
  private cardHud!: Phaser.GameObjects.Text;
  private hintHud!: Phaser.GameObjects.Text;
  private bossHud!: Phaser.GameObjects.Text;
  private overlayBox!: Phaser.GameObjects.Rectangle;
  private overlayTitle!: Phaser.GameObjects.Text;
  private overlayBody!: Phaser.GameObjects.Text;
  private overlayButton!: Phaser.GameObjects.Text;
  private cardActionButtons: Phaser.GameObjects.Text[] = [];
  private touchBackdrop!: Phaser.GameObjects.Graphics;

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!this.ready || !this.enterGate.accept(event)) return;
    if (event.code === 'Escape') {
      if (this.panel === 'pause' || this.panel === 'cards' || this.panel === 'journal' || this.panel === 'secret') {
        this.closeOverlay();
      } else if (this.panel === null) {
        this.openPause();
      }
      return;
    }
    if (event.code === 'KeyR' && (this.panel === 'death' || this.panel === 'pause' || this.panel === null)) {
      this.restartFromCheckpoint();
      return;
    }
    if (event.code === 'KeyQ' && this.panel === 'pause') {
      this.scene.start('ChapterSelectScene', { mode: 'campaign', selectedLevelId: this.chapterId });
      return;
    }
    if (event.code === 'KeyC' && (this.panel === null || this.panel === 'cards')) {
      if (this.panel === 'cards') this.closeOverlay();
      else this.openCardsPanel();
      return;
    }
    if (event.code === 'KeyM' && (this.panel === null || this.panel === 'journal')) {
      if (this.panel === 'journal') this.closeOverlay();
      else this.openJournalPanel();
      return;
    }
    if (event.code === 'KeyV') {
      const label = this.audio.cycleVolume();
      this.showHint(label, 90);
      return;
    }
    if (event.code === 'KeyF' && this.panel === null) {
      this.inspectNearbySecret();
      return;
    }
    if (this.panel === 'cards') {
      const pending = this.cardRun.snapshot().pending;
      if (pending) {
        if (event.code === 'Digit1' && pending.cards[0]) { this.pickDraftCard(pending.cards[0]); return; }
        if (event.code === 'Digit2' && pending.cards[1]) { this.pickDraftCard(pending.cards[1]); return; }
        if (event.code === 'Digit3' && pending.cards[2]) { this.pickDraftCard(pending.cards[2]); return; }
        if (event.code === 'KeyE') { this.useReroll(); return; }
      }
    }
    if (event.code === 'Enter') {
      this.confirmPanelAction();
    }
  };

  constructor() { super({ key: 'CampaignStoryScene' }); }

  preload(): void {
    const byName = new Map(commonAssets.map((a) => [a.name, a.url]));
    if (!this.textures.exists('fighter_directional')) {
      this.load.spritesheet('fighter_directional', '/art/actors/player/sheet-transparent.png', {
        frameWidth: ANIMATION_CONFIG.avatar.frameSizePx,
        frameHeight: ANIMATION_CONFIG.avatar.frameSizePx,
      });
    }
    for (const id of WEAPON_IDS) {
      const url = byName.get(`prop_${id}`);
      if (url && !this.textures.exists(`wpn_${id}`)) this.load.image(`wpn_${id}`, url);
    }
    const musicUrl = byName.get('music_battle_ink');
    if (musicUrl && !this.cache.audio.exists('music_battle_ink')) {
      this.load.audio('music_battle_ink', musicUrl);
    }
  }

  create(data?: StorySceneData): void {
    const urlChapter = new URLSearchParams(window.location.search).get('campaignStory');
    const resolvedId = data?.chapterId ?? (urlChapter && urlChapter in CAMPAIGN_STORY_SLICES ? urlChapter : 'blood-night');
    this.spec = getCampaignStorySlice(resolvedId);
    this.chapterId = this.spec.graybox.chapter.id;

    const issues = validateStorySliceSpec(this.spec);
    if (issues.length) {
      throw new Error(`章节 ${this.chapterId} 竖切配置无效：${issues.map((i) => i.message).join('；')}`);
    }

    this.runtime = new CampaignEncounterRuntime(this.spec, data?.retry);
    this.cardRun = new CampaignCardRun({
      state: data?.cards,
      seed: 20261223,
      fixedCards: this.spec.fixedCards,
      draftNodes: this.spec.draftNodes,
      secrets: this.spec.secrets,
    });
    if (!data?.cards && data?.carriedEndCardId && this.cardRun.cardById(data.carriedEndCardId)) {
      this.cardRun.grantFixedReward('carried-end-card', data.carriedEndCardId);
    }
    this.secretJournal = new CampaignSecretJournal(this.spec.secrets, data?.secrets);
    this.clock = new FrameClock();
    this.bus = new EventBus<CombatEvents>();
    this.buffer = new InputBuffer();
    this.playerAlive = true;
    this.playerCycle = 0;
    this.enemyCycle = 0;
    this.playerDeathFrames = 0;
    this.enemyDeathFrames = 0;
    this.prevPlayerActive = false;
    this.prevEnemyActive = false;
    this.playerHitLedger.reset();
    this.enemyHitLedger.reset();
    this.activeEnemy = null;
    this.activeEnemyConfig = null;
    this.activeHazards = new HazardField([]);
    this.finalBoss = null;
    this.panel = null;
    this.hintText = '';
    this.hintFrames = 0;
    this.worldObjects.length = 0;
    this.uiObjects.length = 0;
    this.npcSprites.clear();
    this.secretLabels.clear();
    this.cardActionButtons = [];

    const startPos = this.runtime.activeCheckpoint.position;
    const radius = this.spec.graybox.chapter.map.actorRadius;
    this.cameras.main.setBackgroundColor(PAPER);

    this.weapon = new WeaponManager({
      registry: WEAPON_REGISTRY,
      wearMultiplier: () => this.cardRun.effects.wearMultiplier,
    });
    this.weapon.equipStartingWeapon('long_saber');

    this.controls = new TouchControls(this, this.clock, this.buffer);
    const dynamicMove = (from: Vec2, delta: Vec2): Vec2 => {
      const world = this.spec.graybox.chapter.map.worldBounds;
      const blocks = this.runtime.activeCollisionBlocks();
      const allowed = makeMoveResolver({ x: radius, y: radius }, blocks)(from, delta);
      const nx = Math.min(world.x + world.width - radius, Math.max(world.x + radius, from.x + allowed.x));
      const ny = Math.min(world.y + world.height - radius, Math.max(world.y + radius, from.y + allowed.y));
      return { x: nx - from.x, y: ny - from.y };
    };

    this.player = new PlayerController({
      input: this.controls,
      weapon: this.weapon,
      move: dynamicMove,
      initialPosition: startPos,
      modifiers: () => this.cardRun.effects,
    });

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

    this.combat = new CombatSystem({
      clock: this.clock,
      events: this.bus,
      getCombatant: (id) => {
        if (id === PLAYER_ID) return this.playerView;
        if (id === ENEMY_ID && this.activeEnemy) return this.activeEnemy;
        const haz = this.activeHazards.getCombatant(id);
        if (haz) return haz;
        if (id >= 99000) {
          return {
            id,
            getPosition: () => this.player.getPosition(),
            getFacing: () => ({ x: 0, y: 1 }),
            is_invincible: () => false,
            is_parrying: () => false,
            is_blocking: () => false,
            isAlive: () => true,
            isEnemy: () => false,
          };
        }
        return undefined;
      },
      getWeapon: (id) => (id === PLAYER_ID ? this.weapon : undefined),
      getLivingEnemyCount: () => (this.activeEnemy?.isAlive() ? 1 : 0),
    });

    this.bindCombatEvents();

    this.worldGfx = this.add.graphics().setDepth(0);
    this.telegraphGfx = this.add.graphics().setDepth(5);
    this.dynamicGfx = this.add.graphics().setDepth(10);
    this.worldObjects.push(this.worldGfx, this.telegraphGfx, this.dynamicGfx);
    this.drawStaticWorld();

    this.playerAvatar = new FighterAvatar(this, 'fighter_directional', 'wpn_long_saber', 'player');
    this.worldObjects.push(this.playerAvatar.container);

    this.followProxy = this.add.rectangle(startPos.x, startPos.y, 1, 1, 0, 0).setVisible(false);
    this.worldObjects.push(this.followProxy);
    this.cam = new CameraController(this.spec.graybox.chapter.map.worldBounds, startPos);
    this.cameras.main.setBounds(0, 0, this.spec.graybox.chapter.map.worldBounds.width, this.spec.graybox.chapter.map.worldBounds.height);
    this.cameras.main.startFollow(this.followProxy, true, 0.14, 0.14);

    this.drawHud();
    this.uiCamera = this.cameras.add(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);
    this.cameras.main.ignore(this.uiObjects);
    this.uiCamera.ignore(this.worldObjects);

    this.mapRenderer = new CampaignMapRenderer(
      this,
      this.chapterId,
      this.spec.graybox.chapter.map.worldBounds,
      (obj) => {
        this.worldObjects.push(obj);
        this.uiCamera.ignore(obj);
      },
    );
    void this.mapRenderer.load();

    this.audio = new BattleAudio(this, getGameSession(this.game.registry));
    const audioTheme = CHAPTER_AUDIO_THEMES[this.chapterId];
    this.audio.start(audioTheme ? { rate: audioTheme.rate, musicScale: audioTheme.musicScale } : undefined);

    this.refreshDynamicWorld();
    this.refreshHud();

    window.addEventListener('keydown', this.onKeyDown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.ready = false;
      window.removeEventListener('keydown', this.onKeyDown);
      this.audio.destroy();
      this.mapRenderer?.destroy();
      this.mapRenderer = null;
      this.clearActiveEnemy();
      this.clearCardActionButtons();
    });
    this.ready = true;
  }

  update(_time: number, deltaMs: number): void {
    if (!this.ready) return;

    if (this.hintFrames > 0) {
      this.hintFrames -= 1;
      if (this.hintFrames === 0) this.hintText = '';
    }

    if (this.panel !== null) {
      this.controls.draw();
      this.refreshHud();
      return;
    }

    this.clock.advance(deltaMs, () => this.stepFixedFrame());
    this.renderCharacters();
    this.refreshDynamicWorld();
    this.refreshHud();
    this.controls.draw();
  }

  /** 只读快照供 DEV 隔离无头浏览器验收使用；无任何状态写入入口。 */
  inspectionSnapshot(): object {
    const pPos = this.player.getPosition();
    const ePos = this.activeEnemy?.getPosition() ?? null;
    const cardSnap = this.cardRun.snapshot();
    const progress = getGameSession(this.game.registry).campaignProgress;
    const nearbySecret = this.secretJournal.nearby(pPos, this.runtime.committedFacts);
    return JSON.parse(JSON.stringify({
      scene: 'CampaignStoryScene',
      ready: this.ready,
      chapterId: this.chapterId,
      mapId: this.spec.graybox.chapter.map.id,
      mapRenderer: this.mapRenderer?.snapshot() ?? null,
      panel: this.panel,
      phase: this.runtime.phase,
      activeEncounterId: this.runtime.activeEncounterId,
      player: {
        position: pPos,
        facing: this.player.getFacing(),
        state: this.player.getState(),
        alive: this.playerAlive,
      },
      enemy: this.activeEnemy ? {
        id: this.runtime.activeEncounterId,
        position: ePos,
        state: this.activeEnemy.getState(),
        attackPhase: this.activeEnemy.getAttackPhase(),
        alive: this.activeEnemy.isAlive(),
      } : null,
      enemyVisual: this.activeEnemyVisual,
      audio: this.audio.snapshot(),
      hazards: this.activeHazards.snapshot().map((h) => ({
        id: h.id, label: h.label, phase: h.phase, bounds: h.bounds,
      })),
      switches: this.runtime.switchViews(this.runtime.activeEncounterId),
      curtains: this.runtime.activeEncounterId
        ? this.runtime.getCurtainSpecs(this.runtime.activeEncounterId).map((c) => solveCurtainHemState(c, this.runtime.elapsedFrames))
        : [],
      wind: this.runtime.activeEncounterId
        ? this.runtime.getWindSpecs(this.runtime.activeEncounterId).map((w) => solveWindState(w, this.runtime.elapsedFrames))
        : [],
      grid: this.runtime.activeEncounterId
        ? this.runtime.getGridSpecs(this.runtime.activeEncounterId).map((g) => solveGridStepState(g, this.runtime.elapsedFrames))
        : [],
      tide: this.runtime.activeEncounterId
        ? this.runtime.getTideSpecs(this.runtime.activeEncounterId).map((t) => solveTideState(t, this.runtime.elapsedFrames))
        : [],
      trail: this.runtime.activeEncounterId
        ? this.runtime.getTrailSpecs(this.runtime.activeEncounterId).map((tr) => solveTrailDangerState(tr, this.runtime.elapsedFrames))
        : [],
      dropBoards: this.runtime.activeEncounterId
        ? this.runtime.getDropBoardSpecs(this.runtime.activeEncounterId).map((db) => solveDropBoardState(db, this.runtime.elapsedFrames))
        : [],
      finalBoss: this.finalBoss ? this.finalBoss.snapshot() : null,
      gates: this.runtime.gateStates(),
      committedFacts: this.runtime.committedFacts,
      resolvedEncounterIds: this.runtime.resolvedEncounterIds,
      grantedRewardIds: this.runtime.grantedRewardIds,
      checkpoint: this.runtime.activeCheckpoint,
      deaths: this.runtime.deaths,
      elapsedFrames: this.runtime.elapsedFrames,
      chapterComplete: this.runtime.chapterComplete,
      nextChapterHint: this.spec.nextChapterHint,
      npcs: this.spec.graybox.npcSpawns.map((npc) => ({
        id: npc.id,
        position: npc.position,
        unlocked: npc.prerequisiteFacts.every((f) => this.runtime.committedFacts.includes(f)),
      })),
      cards: {
        owned: cardSnap.owned,
        equipped: cardSnap.equipped,
        claimedDraftIds: cardSnap.claimedDraftIds,
        claimedFixedRewardIds: cardSnap.claimedFixedRewardIds,
        pending: cardSnap.pending,
        rerolls: cardSnap.rerolls,
        combos: this.cardRun.effects.combos,
        eligibleDraftId: this.cardRun.eligibleDraftNode(this.runtime.committedFacts)?.id ?? null,
      },
      secrets: {
        discovered: this.secretJournal.discovered,
        nearbyId: nearbySecret?.id ?? null,
      },
      campaignProgress: {
        completedChapterIds: progress.getCompletedChapterIds(),
        continueChapterId: progress.getContinueChapterId(),
        codexCardIds: progress.getCodexCardIds(),
        persisted: progress.isPersisted(),
      },
      controls: {
        confirm: { x: 640, y: 505 },
        cards: { x: 870, y: 38 },
        inspect: { x: 960, y: 38 },
        journal: { x: 1050, y: 38 },
        retry: { x: 1135, y: 38 },
        pause: { x: 1220, y: 38 },
      },
    }));
  }

  private stepFixedFrame(): void {
    if (this.panel !== null) return;
    this.runtime.stepFrame(false);

    this.player.update();
    this.controls.endFrame();

    const pPos = this.player.getPosition();
    const radius = this.spec.graybox.chapter.map.actorRadius;
    const moving = Math.hypot(this.player.getVelocity().x, this.player.getVelocity().y) > 4;
    this.playerCycle = advanceAvatarCycle(this.playerCycle, moving);

    for (const gate of this.runtime.gateStates()) {
      if (!gate.open && Math.hypot(pPos.x - (gate.bounds.x + gate.bounds.width / 2), pPos.y - (gate.bounds.y + gate.bounds.height / 2)) < 220) {
        this.showHint(gate.closedHint, 90);
      }
    }

    const nearbySecret = this.secretJournal.nearby(pPos, this.runtime.committedFacts);
    const nearbySwitch = this.runtime.switchViews(this.runtime.activeEncounterId)
      .find((sw) => Math.hypot(pPos.x - sw.position.x, pPos.y - sw.position.y) <= sw.radius);
    if (nearbySwitch && this.runtime.phase === 'combat' && !this.hintText) {
      this.showHint(`靠近「${nearbySwitch.label}」（${nearbySwitch.diverted ? '已切空轨' : '主轨'}），按 F 切换`, 45);
    } else if (nearbySecret && !this.hintText) {
      this.showHint(`靠近遗闻「${nearbySecret.name}」，按 F 探查`, 45);
    }

    if (this.runtime.phase === 'idle') {
      const triggered = this.runtime.checkTrigger(pPos);
      if (triggered) {
        this.startEncounterIntro(triggered.id);
        return;
      }
      const exitCheck = this.runtime.tryCompleteAtExit(pPos);
      if (exitCheck.completed) {
        this.openVictoryOverlay();
        return;
      }
      if (exitCheck.hint) {
        this.showHint(exitCheck.hint, 120);
      }
    }

    if (this.runtime.phase === 'combat' && this.activeEnemy && this.activeEnemyConfig) {
      this.activeHazards.step();
      this.activeEnemy.update({
        getPosition: () => this.player.getPosition(),
        getFacing: () => this.player.getFacing(),
        getActionStateView: () => this.player.getActionStateView(),
      });
      this.enemyCycle = advanceAvatarCycle(this.enemyCycle, this.activeEnemy.getState() === 'Approach');

      const ePos = this.activeEnemy.getPosition();
      const playerActive = this.player.isInActiveFrames();
      const enemyActive = this.activeEnemy.isInActiveFrames();
      if (playerActive && !this.prevPlayerActive) this.playerHitLedger.reset();
      if (enemyActive && !this.prevEnemyActive) this.enemyHitLedger.reset();

      const curWeapon = this.weapon.isEmptyHanded() ? null : this.weapon.getCurrentWeapon();
      const fx = this.cardRun.effects;
      if (
        this.playerAlive && playerActive && this.activeEnemy.isAlive() && curWeapon
        && isTargetInAttackSector(
          pPos, this.player.getFacing(), ePos,
          curWeapon.reach + fx.reachBonus, ENEMY_RADIUS, curWeapon.attackArcDegrees + fx.arcBonus,
        )
        && this.playerHitLedger.registerHit(ENEMY_ID)
      ) {
        if (this.finalBoss && !this.finalBoss.canAcceptDisarm()) {
          this.showHint(`尚未至决胜轮 · ${this.finalBoss.currentPhase.mechanismHint}`, 90);
        } else {
          this.combat.enqueueHit(PLAYER_ID, ENEMY_ID, 'MELEE');
        }
      }

      if (
        this.playerAlive && enemyActive
        && isTargetInAttackSector(ePos, this.activeEnemy.getFacing(), pPos, this.activeEnemyConfig.weaponAttackRange, radius, this.activeEnemyConfig.weaponAttackArcDegrees)
        && this.enemyHitLedger.registerHit(PLAYER_ID)
      ) {
        this.combat.enqueueHit(ENEMY_ID, PLAYER_ID, 'MELEE');
      }

      const encId = this.runtime.activeEncounterId ?? '';
      const enabledHazards = this.runtime.activeEncounterHazardIds(encId, this.runtime.elapsedFrames);
      for (const hit of this.activeHazards.hits([{ id: PLAYER_ID, position: pPos, radius, alive: this.playerAlive }])) {
        if (enabledHazards.has(hit.hazardId)) {
          this.combat.enqueueHit(hit.hazardId, hit.targetId, 'HAZARD');
        }
      }
      const pBox = { x: pPos.x - radius, y: pPos.y - radius, width: radius * 2, height: radius * 2 };
      for (const grid of this.runtime.getGridSpecs(encId)) {
        const gs = solveGridStepState(grid, this.runtime.elapsedFrames);
        for (const cell of gs.cells) {
          if (cell.phase === 'active' && this.playerAlive && aabbOverlap(pBox, cell.bounds)) {
            this.combat.enqueueHit(99001, PLAYER_ID, 'HAZARD');
          }
        }
      }
      for (const tide of this.runtime.getTideSpecs(encId)) {
        const ts = solveTideState(tide, this.runtime.elapsedFrames);
        for (const flood of ts.floodBounds) {
          if (this.playerAlive && aabbOverlap(pBox, flood)) {
            this.combat.enqueueHit(99002, PLAYER_ID, 'HAZARD');
          }
        }
      }
      for (const trail of this.runtime.getTrailSpecs(encId)) {
        const trs = solveTrailDangerState(trail, this.runtime.elapsedFrames);
        for (const mark of trs.marks) {
          if (mark.phase === 'active' && this.playerAlive && aabbOverlap(pBox, mark.bounds)) {
            this.combat.enqueueHit(99003, PLAYER_ID, 'HAZARD');
          }
        }
      }
      for (const db of this.runtime.getDropBoardSpecs(encId)) {
        const dbs = solveDropBoardState(db, this.runtime.elapsedFrames);
        const onSafeRidge = dbs.stoneRidgeSafeZones.some((z) => aabbOverlap(pBox, z.bounds));
        if (!onSafeRidge) {
          for (const board of dbs.boards) {
            if (board.state === 'dropped' && this.playerAlive && aabbOverlap(pBox, board.bounds)) {
              this.combat.enqueueHit(99004, PLAYER_ID, 'HAZARD');
            }
          }
        }
      }
      if (this.finalBoss) {
        this.finalBoss.step(false);
        const adv = this.finalBoss.tryAdvanceWithPosition(pPos);
        if (adv.advanced) {
          this.audio.playSfx('phase_shift');
          this.showHint(`终战转段：${this.finalBoss.currentPhase.label} · ${this.finalBoss.currentPhase.mechanismHint}`, 150);
        }
      }

      if (this.prevPlayerActive && !playerActive && !this.playerHitLedger.hasHit(ENEMY_ID)) {
        this.combat.reportAttackWhiffed(PLAYER_ID);
      }
      this.prevPlayerActive = playerActive;
      this.prevEnemyActive = enemyActive;

      this.combat.resolveFrame();
    }

    if (!this.playerAlive) this.playerDeathFrames += 1;
    if (this.activeEnemy && !this.activeEnemy.isAlive()) this.enemyDeathFrames += 1;

    this.cam.stepLogic(this.player.getPosition(), this.player.getVelocity());
    const pt = this.cam.getFollowPoint();
    this.followProxy.setPosition(pt.x, pt.y);
  }

  private bindCombatEvents(): void {
    this.bus.on('ENEMY_KILLED', () => {
      const id = this.runtime.activeEncounterId;
      if (this.finalBoss && !this.finalBoss.canAcceptDisarm()) return;
      this.audio.playSfx('kill_ring');
      this.activeEnemy?.onKilled();
      if (id && this.runtime.onCombatEnemyDefeated(id)) this.openOutcomeOverlay(id);
    });
    this.bus.on('PLAYER_DIED', () => {
      this.playerAlive = false;
      this.audio.playSfx('player_death');
      this.audio.setLevel(AUDIO_CONFIG.battleMusic.deathVolume);
      this.finalBoss?.resetAll();
      this.runtime.recordPlayerDeath();
      this.openDeathOverlay();
    });
    this.bus.on('PARRY_SUCCESS', () => {
      this.audio.playSfx('parry');
      this.activeEnemy?.onParried();
      this.showHint('弹反成功！趁硬直反击', 60);
    });
    this.bus.on('BLOCK_SUCCESS', () => {
      this.audio.playSfx('block');
      this.player.onBlockSuccess();
      this.showHint('格挡成功', 45);
    });
    this.bus.on('ATTACK_WHIFFED', ({ attackerId }) => {
      if (attackerId === PLAYER_ID) this.player.onAttackWhiffed();
    });
  }

  private startEncounterIntro(encounterId: string): void {
    const encounter = this.runtime.getEncounter(encounterId);
    const combatSpec = this.runtime.getCombatSpec(encounterId);
    if (!encounter || !combatSpec) return;

    this.spawnEncounterActors(encounterId);
    const dialogue = this.spec.graybox.chapter.dialogues.find((d) => d.id === encounter.dialogueId);
    const name = this.spec.graybox.labels[encounter.id] ?? encounter.id;
    const loc = this.spec.graybox.labels[encounter.locationId] ?? encounter.locationId;
    this.openOverlay('intro', `${loc} · ${name}`, (dialogue?.lines ?? []).join('\n'), '接战（Enter）');
  }

  private spawnEncounterActors(encounterId: string): void {
    const encounter = this.runtime.getEncounter(encounterId);
    const combatSpec = this.runtime.getCombatSpec(encounterId);
    if (!encounter || !combatSpec) return;

    this.clearActiveEnemy();
    this.activeEnemyConfig = combatSpec.enemyConfig;
    this.activeHazards = new HazardField(combatSpec.hazardSpecs);
    this.finalBoss = this.runtime.finalBossEncounterId === encounterId
      ? new CampaignFinalBossController()
      : null;
    const move = makeMoveResolver({ x: ENEMY_RADIUS, y: ENEMY_RADIUS }, this.runtime.activeCollisionBlocks());
    this.activeEnemy = new EnemyAI({
      entityId: ENEMY_ID,
      clock: this.clock,
      config: combatSpec.enemyConfig,
      los: (from, to) => checkLineOfSight(from, to, this.runtime.activeCollisionBlocks()),
      initialPosition: encounter.spawn,
      initialFacing: { x: 0, y: 1 },
      move,
    });
    const vis = getCampaignBossVisual(encounterId);
    this.activeEnemyVisual = vis;
    this.activeEnemyAvatar = new FighterAvatar(this, 'fighter_directional', `wpn_${combatSpec.weaponId}`, 'enemy', {
      tint: vis.tint,
      scale: vis.scale,
    });
    this.worldObjects.push(this.activeEnemyAvatar.container);
    this.uiCamera.ignore(this.activeEnemyAvatar.container);

    const isMajor = vis.role === 'boss';
    if (isMajor) {
      const ringRadius = encounterId === 'pei-zhao-chuan' ? 42 : 34;
      const ring = this.add.graphics().lineStyle(3, vis.accentColor, 0.85).strokeCircle(0, 0, ringRadius);
      if (encounterId === 'pei-zhao-chuan') {
        ring.lineStyle(2, INK, 0.65).strokeCircle(0, 0, ringRadius + 10);
      }
      this.activeEnemyAvatar.container.addAt(ring, 0);
    }
    const label = this.add.text(0, -108 * vis.scale, `${vis.epithet} · ${vis.displayName}`, {
      fontFamily: FONT,
      fontSize: isMajor ? '18px' : '15px',
      color: '#E7DFCC',
      backgroundColor: isMajor ? '#A6231A' : '#1B1712',
      padding: { x: 6, y: 2 },
    }).setOrigin(0.5);
    this.enemyDecorations.push(label);
    this.worldObjects.push(label);
    this.uiCamera.ignore(label);

    this.prevPlayerActive = false;
    this.prevEnemyActive = false;
    this.playerHitLedger.reset();
    this.enemyHitLedger.reset();
    this.enemyDeathFrames = 0;
  }

  private clearActiveEnemy(): void {
    if (this.activeEnemyAvatar) {
      this.activeEnemyAvatar.container.destroy();
      this.activeEnemyAvatar = null;
    }
    for (const dec of this.enemyDecorations) dec.destroy();
    this.enemyDecorations.length = 0;
    this.activeEnemyVisual = null;
    this.activeEnemy = null;
    this.activeEnemyConfig = null;
    this.activeHazards = new HazardField([]);
    this.finalBoss = null;
  }

  private openOutcomeOverlay(encounterId: string): void {
    const combatSpec = this.runtime.getCombatSpec(encounterId);
    const encounter = this.runtime.getEncounter(encounterId);
    const outcome = encounter ? this.spec.graybox.chapter.outcomes.find((o) => o.id === encounter.outcomeId) : undefined;
    const name = this.spec.graybox.labels[encounterId] ?? encounterId;
    this.openOverlay(
      'outcome',
      `战果收束 · ${name}`,
      `${combatSpec?.disarmText ?? ''}\n\n${outcome?.text ?? ''}`,
      '收下并开路（Enter）',
    );
  }

  private openCardsPanel(): void {
    const pending = this.cardRun.openDraft(this.runtime.committedFacts);
    const snap = this.cardRun.snapshot();
    const combos = this.cardRun.effects.combos;
    this.clearCardActionButtons();

    if (pending) {
      const node = this.cardRun.eligibleDraftNode(this.runtime.committedFacts);
      const lines = pending.cards.map((id, i) => {
        const c = this.cardRun.cardById(id)!;
        return `[${i + 1}] ${c.name}（${CARD_SCHOOLS[c.school].name}）· ${c.description}`;
      });
      this.openOverlay(
        'cards',
        `心诀三选一 · ${node?.label ?? pending.nodeId}`,
        `换签可用：${snap.rerolls}　｜　已装备：${snap.equipped.length}/3　｜　组合：${combos.join('、') || '无'}\n${lines.join('\n')}`,
        '暂不选（Esc）',
      );
      pending.cards.forEach((id, idx) => {
        const c = this.cardRun.cardById(id)!;
        const btn = this.add.text(440 + idx * 200, 442, `[${idx + 1}] ${c.name}`, {
          fontFamily: FONT, fontSize: '20px', color: '#E7DFCC', backgroundColor: '#6E655A', padding: { x: 14, y: 7 },
        }).setOrigin(0.5).setDepth(1012).setInteractive({ useHandCursor: true })
          .on('pointerdown', () => this.pickDraftCard(id));
        this.cardActionButtons.push(btn);
        this.uiObjects.push(btn);
        this.cameras.main.ignore(btn);
      });
      if (!pending.rerolled && snap.rerolls > 0) {
        const rerollBtn = this.add.text(640, 398, `换签（E · 剩余 ${snap.rerolls}）`, {
          fontFamily: FONT, fontSize: '18px', color: '#E7DFCC', backgroundColor: '#9E6B3C', padding: { x: 16, y: 6 },
        }).setOrigin(0.5).setDepth(1012).setInteractive({ useHandCursor: true })
          .on('pointerdown', () => this.useReroll());
        this.cardActionButtons.push(rerollBtn);
        this.uiObjects.push(rerollBtn);
        this.cameras.main.ignore(rerollBtn);
      }
      return;
    }

    const ownedLines = snap.owned.length
      ? snap.owned.map((id) => {
        const c = this.cardRun.cardById(id)!;
        const mark = snap.equipped.includes(id) ? '★' : '○';
        return `${mark} ${c.name}（${CARD_SCHOOLS[c.school].name}）· ${c.description}`;
      })
      : ['尚未获得心诀。'];
    this.openOverlay(
      'cards',
      `心诀行囊（${snap.equipped.length}/3）`,
      `当前组合：${combos.join('、') || '无'}　｜　换签：${snap.rerolls}\n\n${ownedLines.join('\n')}`,
      '返回（Esc / Enter）',
    );
  }

  private pickDraftCard(cardId: string): void {
    if (this.cardRun.chooseDraftCard(cardId)) {
      const card = this.cardRun.cardById(cardId);
      this.closeOverlay();
      this.showHint(`已习得心诀「${card?.name ?? cardId}」`, 120);
    }
  }

  private useReroll(): void {
    if (this.cardRun.reroll()) {
      this.openCardsPanel();
    }
  }

  private inspectNearbySecret(): void {
    const pPos = this.player.getPosition();
    const sw = this.runtime.toggleNearbySwitch(pPos);
    if (sw.toggled) {
      this.audio.playSfx('switch_toggle');
      this.showHint(`已切换「${sw.label ?? sw.switchId}」→ ${sw.diverted ? '空轨分流' : '主轨'}`, 90);
      return;
    }
    const res = this.secretJournal.interact(pPos, this.runtime.committedFacts);
    if (!res) {
      this.showHint('附近暂无可探查遗闻。', 60);
      return;
    }
    let extra = '';
    if (res.found && this.cardRun.grantReroll(res.secret.id)) {
      this.audio.playSfx('secret_found');
      extra = '\n\n获得换签 ×1（可在三选一面板按 E 使用）。';
    }
    this.openOverlay(
      'secret',
      `遗闻 · ${res.secret.name}（${res.step}/${res.secret.interactions}）`,
      `${res.text}${res.found ? `\n${res.secret.story}` : ''}${extra}`,
      '收好（Enter）',
    );
  }

  private openJournalPanel(): void {
    const progress = getGameSession(this.game.registry).campaignProgress;
    const discovered = this.secretJournal.discovered;
    const facts = this.runtime.committedFacts.join('、') || '无';
    const codex = progress.getCodexCardIds();
    this.openOverlay(
      'journal',
      '拾遗与证物',
      `已发现遗闻：${discovered.length}/3（${discovered.join('、') || '无'}）\n已提交事实：${facts}\nV2 图鉴已登记：${codex.length} 张　｜　存档：${progress.isPersisted() ? '已持久化' : '会话内存'}`,
      '返回（Esc / Enter）',
    );
  }

  private openPause(): void {
    this.openOverlay(
      'pause',
      '暂停',
      `检查点：${this.runtime.activeCheckpoint.id}　｜　已结算：${this.runtime.resolvedEncounterIds.length}/4　｜　倒下：${this.runtime.deaths}\n\nWASD/方向键移动　J 斩　K 重斩　L 格挡/弹反　Space 闪避\nC 心诀　F 探查　M 拾遗　R 回检查点　Q 返回十章卷宗`,
      '继续（Esc / Enter）',
    );
  }

  private openDeathOverlay(): void {
    this.openOverlay(
      'death',
      '风止于刃前',
      `将从安全点「${this.runtime.activeCheckpoint.id}」重试，已提交战果与心诀保留。\n累计倒下：${this.runtime.deaths} 次`,
      '重试检查点（Enter / R）',
    );
  }

  private openVictoryOverlay(): void {
    this.audio.playSfx('third_bell');
    const progress = getGameSession(this.game.registry).campaignProgress;
    progress.completeChapter(this.chapterId);
    const sec = Math.floor(this.runtime.elapsedFrames / 60);
    const saveState = progress.isPersisted() ? 'V2 进度已保存' : '存储受限，仅保留当前会话';
    const nextDelivered = this.spec.nextChapterHint.chapterId in CAMPAIGN_STORY_SLICES;
    this.openOverlay(
      'victory',
      `${this.chapterId} · 暂告收束`,
      `四场交手已结，图鉴登记：${progress.getCodexCardIds().length} 张（${saveState}）\n倒下：${this.runtime.deaths} 次　｜　用时：${sec} 秒\n\n下一站：${this.spec.nextChapterHint.title}（${this.spec.nextChapterHint.chapterId}）\n${this.spec.nextChapterHint.reason}`,
      nextDelivered ? `前往「${this.spec.nextChapterHint.title}」（Enter）` : '重新体验（Enter）',
    );
  }

  private openOverlay(panel: StoryPanel, title: string, body: string, buttonText: string): void {
    this.panel = panel;
    this.audio?.setLevel(AUDIO_CONFIG.battleMusic.pausedVolume);
    this.finalBoss?.pause();
    this.controls.setVisible(false);
    this.touchBackdrop.setVisible(false);
    this.overlayBox.setVisible(true);
    this.overlayTitle.setText(title).setVisible(true);
    this.overlayBody.setText(body).setVisible(true);
    this.overlayButton.setText(buttonText).setVisible(true);
  }

  private closeOverlay(): void {
    this.clearCardActionButtons();
    this.panel = null;
    this.audio?.setLevel(AUDIO_CONFIG.battleMusic.volume);
    this.finalBoss?.resume();
    this.controls.setVisible(true);
    this.touchBackdrop.setVisible(true);
    this.overlayBox.setVisible(false);
    this.overlayTitle.setVisible(false);
    this.overlayBody.setVisible(false);
    this.overlayButton.setVisible(false);
  }

  private clearCardActionButtons(): void {
    for (const btn of this.cardActionButtons) btn.destroy();
    this.cardActionButtons = [];
  }

  private confirmPanelAction(): void {
    if (this.panel === 'intro') {
      this.runtime.confirmIntro();
      this.closeOverlay();
    } else if (this.panel === 'outcome') {
      const result = this.runtime.commitOutcome();
      if (result.committed) {
        this.audio.playSfx(
          result.encounterId === 'a-que' || result.encounterId === 'pei-zhao-chuan'
            ? 'third_bell'
            : 'gate_open',
        );
      }
      if (result.committed && result.rewardId && result.encounterId) {
        const enc = this.runtime.getEncounter(result.encounterId);
        const reward = enc ? this.spec.graybox.chapter.rewards.find((r) => r.id === enc.rewardId) : undefined;
        if (reward) this.cardRun.grantFixedReward(reward.id, reward.cardId);
      }
      this.clearActiveEnemy();
      this.closeOverlay();
      if (result.committed) {
        this.showHint(`已写入战果 · 安全点更新：${result.checkpointId ?? ''}`, 150);
      }
    } else if (this.panel === 'pause' || this.panel === 'cards' || this.panel === 'journal' || this.panel === 'secret') {
      this.closeOverlay();
    } else if (this.panel === 'death') {
      this.restartFromCheckpoint();
    } else if (this.panel === 'victory') {
      const nextId = this.spec.nextChapterHint.chapterId;
      if (nextId in CAMPAIGN_STORY_SLICES) {
        this.scene.restart({ chapterId: nextId });
      } else {
        this.scene.restart({ chapterId: this.chapterId });
      }
    }
  }

  private restartFromCheckpoint(): void {
    this.scene.restart({
      chapterId: this.chapterId,
      retry: this.runtime.retrySnapshot(),
      cards: this.cardRun.snapshot(),
      secrets: this.secretJournal.snapshot(),
    });
  }

  private showHint(text: string, frames: number): void {
    this.hintText = text;
    this.hintFrames = frames;
  }

  private renderCharacters(): void {
    const pv = this.player.getActionStateView();
    const pMotion: MotionKey = this.playerAlive ? selectMotion(pv as AnimView) : 'death';
    this.playerAvatar.render({
      position: this.player.getPosition(),
      facing: pv.facing,
      motion: pMotion,
      phase: pv.phase,
      framesInPhase: pv.framesInPhase,
      phaseFrameCount: pv.phaseFrameCount,
      cyclePhase: this.playerCycle,
      deathFrames: this.playerDeathFrames,
    });
    this.playerAvatar.setDepth(this.player.getPosition().y);

    if (this.activeEnemy && this.activeEnemyAvatar) {
      const ev = this.activeEnemy.getActionStateView();
      const eMotion: MotionKey = this.activeEnemy.isAlive() ? selectMotion(ev as unknown as AnimView) : 'death';
      this.activeEnemyAvatar.render({
        position: this.activeEnemy.getPosition(),
        facing: ev.facing,
        motion: eMotion,
        phase: ev.phase,
        framesInPhase: ev.framesInPhase,
        phaseFrameCount: ev.phaseFrameCount,
        cyclePhase: this.enemyCycle,
        deathFrames: this.enemyDeathFrames,
      });
      this.activeEnemyAvatar.setDepth(this.activeEnemy.getPosition().y);
      const label = this.enemyDecorations[0] as Phaser.GameObjects.Text | undefined;
      if (label) {
        const ep = this.activeEnemy.getPosition();
        const sc = this.activeEnemyVisual?.scale ?? 1;
        label.setPosition(ep.x, ep.y - 108 * sc).setDepth(ep.y + 2);
      }
    }
  }

  private drawStaticWorld(): void {
    const { chapter } = this.spec.graybox;
    const g = this.worldGfx;
    g.clear();
    const world = chapter.map.worldBounds;
    g.lineStyle(10, PALE, 0.45).strokeRect(world.x, world.y, world.width, world.height);

    for (const loc of chapter.locations) {
      const b = loc.bounds;
      g.fillStyle(0xdfd5be, 0.14).fillRect(b.x, b.y, b.width, b.height);
      g.lineStyle(2, PALE, 0.36).strokeRect(b.x, b.y, b.width, b.height);
      const label = this.add.text(b.x + b.width / 2, b.y + 52, this.spec.graybox.labels[loc.id] ?? loc.id, {
        fontFamily: FONT, fontSize: '26px', color: '#1B1712', backgroundColor: 'rgba(231,223,204,0.72)', padding: { x: 8, y: 2 },
      }).setOrigin(0.5).setDepth(2);
      this.worldObjects.push(label);
    }

    for (const route of chapter.routes) {
      g.lineStyle(92, OCHRE, 0.08);
      g.beginPath();
      route.points.forEach((pt, i) => (i ? g.lineTo(pt.x, pt.y) : g.moveTo(pt.x, pt.y)));
      g.strokePath();
    }

    for (const wall of chapter.map.collisions) {
      g.fillStyle(INK, 0.24).fillRect(wall.x, wall.y, wall.width, wall.height);
      g.lineStyle(2, INK, 0.65).strokeRect(wall.x, wall.y, wall.width, wall.height);
    }

    for (const cp of chapter.checkpoints) {
      g.lineStyle(3, OCHRE, 0.8).strokeCircle(cp.position.x, cp.position.y, 32);
      const label = this.add.text(cp.position.x, cp.position.y + 48, '歇脚点', {
        fontFamily: FONT, fontSize: '18px', color: '#6E655A',
      }).setOrigin(0.5).setDepth(3);
      this.worldObjects.push(label);
    }

    const exit = this.spec.graybox.exit;
    g.lineStyle(5, OCHRE, 0.95).strokeCircle(exit.x, exit.y, 64);
    const exitLabel = this.add.text(exit.x, exit.y + 84, `出口 · ${this.spec.nextChapterHint.title}`, {
      fontFamily: FONT, fontSize: '22px', color: '#1B1712',
    }).setOrigin(0.5).setDepth(3);
    this.worldObjects.push(exitLabel);

    for (const npc of this.spec.graybox.npcSpawns) {
      const sprite = this.add.sprite(npc.position.x, npc.position.y, 'fighter_directional', 0)
        .setOrigin(0.5, ANIMATION_CONFIG.avatar.feetYPx / ANIMATION_CONFIG.avatar.frameSizePx)
        .setDepth(npc.position.y);
      const label = this.add.text(npc.position.x, npc.position.y + 62, npc.name, {
        fontFamily: FONT, fontSize: '18px', color: '#1B1712',
      }).setOrigin(0.5).setDepth(npc.position.y + 1);
      this.npcSprites.set(npc.id, { sprite, label });
      this.worldObjects.push(sprite, label);
    }

    for (const secret of this.secretJournal.definitions) {
      const label = this.add.text(secret.position.x, secret.position.y, secret.glyph, {
        fontFamily: FONT, fontSize: '22px', color: '#9E6B3C', backgroundColor: '#E7DFCC', padding: { x: 8, y: 4 },
      }).setOrigin(0.5).setDepth(6).setVisible(false);
      this.secretLabels.set(secret.id, label);
      this.worldObjects.push(label);
    }
  }

  private refreshDynamicWorld(): void {
    const dg = this.dynamicGfx;
    dg.clear();
    for (const gate of this.runtime.gateStates()) {
      if (gate.open) {
        dg.lineStyle(2, PALE, 0.35).strokeRect(gate.bounds.x, gate.bounds.y, gate.bounds.width, gate.bounds.height);
      } else {
        dg.fillStyle(CINNABAR, 0.45).fillRect(gate.bounds.x, gate.bounds.y, gate.bounds.width, gate.bounds.height);
        dg.lineStyle(4, INK, 0.95).strokeRect(gate.bounds.x, gate.bounds.y, gate.bounds.width, gate.bounds.height);
      }
    }

    const tg = this.telegraphGfx;
    tg.clear();
    const enabledHazards = this.runtime.activeEncounterId
      ? this.runtime.activeEncounterHazardIds(this.runtime.activeEncounterId, this.runtime.elapsedFrames)
      : new Set<number>();
    for (const h of this.activeHazards.snapshot()) {
      if (!enabledHazards.has(h.id)) {
        tg.lineStyle(1, PALE, 0.2).strokeRect(h.bounds.x, h.bounds.y, h.bounds.width, h.bounds.height);
        continue;
      }
      if (h.phase === 'dormant') {
        tg.lineStyle(2, PALE, 0.35).strokeRect(h.bounds.x, h.bounds.y, h.bounds.width, h.bounds.height);
      } else if (h.phase === 'warning') {
        tg.fillStyle(OCHRE, 0.25 + h.progress * 0.2).fillRect(h.bounds.x, h.bounds.y, h.bounds.width, h.bounds.height);
        tg.lineStyle(3, CINNABAR, 0.75).strokeRect(h.bounds.x, h.bounds.y, h.bounds.width, h.bounds.height);
      } else {
        tg.fillStyle(CINNABAR, 0.62).fillRect(h.bounds.x, h.bounds.y, h.bounds.width, h.bounds.height);
        tg.lineStyle(4, INK, 0.9).strokeRect(h.bounds.x, h.bounds.y, h.bounds.width, h.bounds.height);
      }
    }

    for (const sw of this.runtime.switchViews(this.runtime.activeEncounterId)) {
      dg.fillStyle(sw.diverted ? OCHRE : PALE, 0.75).fillCircle(sw.position.x, sw.position.y, 24);
      dg.lineStyle(3, INK, 0.9).strokeCircle(sw.position.x, sw.position.y, 28);
    }

    if (this.runtime.activeEncounterId) {
      for (const spec of this.runtime.getCurtainSpecs(this.runtime.activeEncounterId)) {
        const state = solveCurtainHemState(spec, this.runtime.elapsedFrames);
        for (const c of state.curtains) {
          dg.fillStyle(PALE, c.isTrueHem ? 0.55 : 0.25).fillRect(c.bounds.x, c.bounds.y, c.bounds.width, c.bounds.height);
          dg.lineStyle(c.isTrueHem ? 5 : 2, c.isTrueHem ? CINNABAR : INK, 0.85).strokeRect(c.bounds.x, c.bounds.y, c.bounds.width, c.bounds.height);
          if (c.isTrueHem) {
            dg.fillStyle(CINNABAR, 0.85).fillRect(c.bounds.x, c.bounds.y + c.bounds.height - 14, c.bounds.width, 14);
          }
        }
      }
      for (const wind of this.runtime.getWindSpecs(this.runtime.activeEncounterId)) {
        const ws = solveWindState(wind, this.runtime.elapsedFrames);
        for (const safe of ws.leeSafeZones) {
          dg.fillStyle(0xd8d0ba, 0.6).fillRect(safe.bounds.x, safe.bounds.y, safe.bounds.width, safe.bounds.height);
          dg.lineStyle(3, OCHRE, 0.9).strokeRect(safe.bounds.x, safe.bounds.y, safe.bounds.width, safe.bounds.height);
        }
      }
      for (const grid of this.runtime.getGridSpecs(this.runtime.activeEncounterId)) {
        const gs = solveGridStepState(grid, this.runtime.elapsedFrames);
        for (const cell of gs.cells) {
          const cx = cell.bounds.x + cell.bounds.width / 2;
          const cy = cell.bounds.y + cell.bounds.height / 2;
          const rx = cell.bounds.width / 2;
          const ry = cell.bounds.height / 2;
          const color = cell.phase === 'active' ? CINNABAR : (cell.phase === 'warning' ? OCHRE : PALE);
          const alpha = cell.phase === 'active' ? 0.55 : (cell.phase === 'warning' ? 0.3 : 0.14);
          tg.fillStyle(color, alpha).lineStyle(cell.phase === 'active' ? 4 : 2, cell.phase === 'safe' ? PALE : INK, 0.85);
          if (cell.shape === 'circle') {
            tg.fillCircle(cx, cy, Math.min(rx, ry)).strokeCircle(cx, cy, Math.min(rx, ry));
          } else if (cell.shape === 'diamond') {
            tg.beginPath();
            tg.moveTo(cx, cy - ry); tg.lineTo(cx + rx, cy); tg.lineTo(cx, cy + ry); tg.lineTo(cx - rx, cy);
            tg.closePath(); tg.fillPath(); tg.strokePath();
          } else {
            tg.fillRect(cell.bounds.x, cell.bounds.y, cell.bounds.width, cell.bounds.height)
              .strokeRect(cell.bounds.x, cell.bounds.y, cell.bounds.width, cell.bounds.height);
          }
        }
      }
      for (const tide of this.runtime.getTideSpecs(this.runtime.activeEncounterId)) {
        const ts = solveTideState(tide, this.runtime.elapsedFrames);
        for (const bank of ts.highBankZones) {
          dg.fillStyle(0xefe8d6, 0.85).fillRect(bank.bounds.x, bank.bounds.y, bank.bounds.width, bank.bounds.height);
          dg.lineStyle(3, OCHRE, 0.9).strokeRect(bank.bounds.x, bank.bounds.y, bank.bounds.width, bank.bounds.height);
        }
        for (const flood of ts.floodBounds) {
          tg.fillStyle(PALE, 0.45).fillRect(flood.x, flood.y, flood.width, flood.height);
          tg.lineStyle(3, INK, 0.7).strokeRect(flood.x, flood.y, flood.width, flood.height);
        }
      }
      for (const trail of this.runtime.getTrailSpecs(this.runtime.activeEncounterId)) {
        const trs = solveTrailDangerState(trail, this.runtime.elapsedFrames);
        for (const mark of trs.marks) {
          const color = mark.phase === 'active' ? CINNABAR : (mark.phase === 'warning' ? OCHRE : PALE);
          const alpha = mark.phase === 'active' ? 0.55 : (mark.phase === 'warning' ? 0.28 : 0.14);
          tg.fillStyle(color, alpha).fillRect(mark.bounds.x, mark.bounds.y, mark.bounds.width, mark.bounds.height);
          tg.lineStyle(mark.phase === 'active' ? 4 : 2, mark.phase === 'dormant' ? PALE : INK, 0.85)
            .strokeRect(mark.bounds.x, mark.bounds.y, mark.bounds.width, mark.bounds.height);
        }
      }
      for (const db of this.runtime.getDropBoardSpecs(this.runtime.activeEncounterId)) {
        const dbs = solveDropBoardState(db, this.runtime.elapsedFrames);
        for (const ridge of dbs.stoneRidgeSafeZones) {
          dg.fillStyle(0xefe8d6, 0.88).fillRect(ridge.bounds.x, ridge.bounds.y, ridge.bounds.width, ridge.bounds.height);
          dg.lineStyle(3, OCHRE, 0.95).strokeRect(ridge.bounds.x, ridge.bounds.y, ridge.bounds.width, ridge.bounds.height);
        }
        for (const board of dbs.boards) {
          if (board.state === 'dropped') {
            tg.fillStyle(INK, 0.55).fillRect(board.bounds.x, board.bounds.y, board.bounds.width, board.bounds.height);
            tg.lineStyle(3, CINNABAR, 0.85).strokeRect(board.bounds.x, board.bounds.y, board.bounds.width, board.bounds.height);
          } else if (board.state === 'warning') {
            tg.fillStyle(OCHRE, 0.35).fillRect(board.bounds.x, board.bounds.y, board.bounds.width, board.bounds.height);
            tg.lineStyle(3, CINNABAR, 0.75).strokeRect(board.bounds.x, board.bounds.y, board.bounds.width, board.bounds.height);
          } else {
            tg.fillStyle(0xdfd5be, 0.65).fillRect(board.bounds.x, board.bounds.y, board.bounds.width, board.bounds.height);
            tg.lineStyle(2, INK, 0.6).strokeRect(board.bounds.x, board.bounds.y, board.bounds.width, board.bounds.height);
          }
        }
      }
      if (this.finalBoss) {
        const z = this.finalBoss.currentPhase.advanceZone;
        dg.fillStyle(this.finalBoss.canAcceptDisarm() ? CINNABAR : OCHRE, 0.22)
          .fillRect(z.x, z.y, z.width, z.height);
        dg.lineStyle(4, this.finalBoss.canAcceptDisarm() ? CINNABAR : OCHRE, 0.95)
          .strokeRect(z.x, z.y, z.width, z.height);
      }
    }

    for (const npc of this.spec.graybox.npcSpawns) {
      const unlocked = npc.prerequisiteFacts.every((f) => this.runtime.committedFacts.includes(f));
      const entry = this.npcSprites.get(npc.id);
      if (entry) {
        entry.sprite.setAlpha(unlocked ? 0.85 : 0.22);
        entry.label.setText(unlocked ? npc.name : `${npc.name}（待开闩）`);
      }
    }

    const discovered = new Set(this.secretJournal.discovered);
    const unlockedIds = new Set(this.secretJournal.unlockedSecrets(this.runtime.committedFacts).map((s) => s.id));
    for (const secret of this.secretJournal.definitions) {
      const show = unlockedIds.has(secret.id) && !discovered.has(secret.id);
      const label = this.secretLabels.get(secret.id);
      if (label) label.setVisible(show);
      if (show) dg.lineStyle(3, OCHRE, 0.9).strokeCircle(secret.position.x, secret.position.y, 26);
    }
  }

  private drawHud(): void {
    const bar = this.add.graphics().fillStyle(PAPER, 0.92).fillRect(0, 0, 1280, 74);
    bar.lineStyle(1, PALE, 0.6).lineBetween(16, 74, 1264, 74);
    this.uiObjects.push(bar);

    const meta = CAMPAIGN_CHAPTER_CATALOG.find((c) => c.id === this.chapterId);
    const titleLabel = meta ? `第 ${String(meta.order).padStart(2, '0')} 章 · 《${meta.title}》` : this.chapterId;
    this.topHud = this.add.text(20, 10, `${titleLabel} · 水墨十章战役`, {
      fontFamily: FONT, fontSize: '20px', color: '#1B1712',
    });
    this.objectiveHud = this.add.text(20, 40, '', {
      fontFamily: FONT, fontSize: '18px', color: '#6E655A',
    });
    this.cardHud = this.add.text(672, 49, '', {
      fontFamily: FONT, fontSize: '16px', color: '#1B1712',
    }).setOrigin(0.5);
    this.bossHud = this.add.text(640, 94, '', {
      fontFamily: FONT, fontSize: '20px', color: '#A6231A', backgroundColor: '#E7DFCC', padding: { x: 10, y: 4 },
    }).setOrigin(0.5);
    this.hintHud = this.add.text(640, 132, '', {
      fontFamily: FONT, fontSize: '18px', color: '#1B1712', backgroundColor: '#E7DFCC', padding: { x: 10, y: 4 },
    }).setOrigin(0.5);

    const makeBtn = (x: number, label: string, onClick: () => void): Phaser.GameObjects.Text =>
      this.add.text(x, 38, label, {
        fontFamily: FONT, fontSize: '15px', color: '#1B1712', backgroundColor: '#DFD5BE', padding: { x: 7, y: 5 },
      }).setOrigin(0.5).setInteractive({ useHandCursor: true }).on('pointerdown', onClick);

    const cardsBtn = makeBtn(790, '心诀(C)', () => { if (this.panel === 'cards') this.closeOverlay(); else if (this.panel === null) this.openCardsPanel(); });
    const inspectBtn = makeBtn(870, '探查(F)', () => { if (this.panel === null) this.inspectNearbySecret(); });
    const journalBtn = makeBtn(950, '拾遗(M)', () => { if (this.panel === 'journal') this.closeOverlay(); else if (this.panel === null) this.openJournalPanel(); });
    const audioBtn = makeBtn(1030, '声音(V)', () => { this.showHint(this.audio.cycleVolume(), 90); });
    const retryBtn = makeBtn(1110, '重试(R)', () => this.restartFromCheckpoint());
    const pauseBtn = makeBtn(1205, '暂停(Esc)', () => { if (this.panel === 'pause') this.closeOverlay(); else if (this.panel === null) this.openPause(); });

    this.touchBackdrop = this.add.graphics().setDepth(990);
    this.touchBackdrop.fillStyle(INK, 0.34);
    this.touchBackdrop.fillCircle(TOUCH_CONFIG.joystick.homeX, TOUCH_CONFIG.joystick.homeY, TOUCH_CONFIG.joystick.maxRadius + 12);
    for (const btn of TOUCH_CONFIG.buttons) {
      this.touchBackdrop.fillCircle(btn.x, btn.y, btn.radius + 4);
    }

    this.overlayBox = this.add.rectangle(640, 360, 760, 410, PAPER, 0.96).setStrokeStyle(3, INK).setDepth(1010).setVisible(false);
    this.overlayTitle = this.add.text(640, 210, '', {
      fontFamily: FONT, fontSize: '30px', color: '#1B1712',
    }).setOrigin(0.5).setDepth(1011).setVisible(false);
    this.overlayBody = this.add.text(640, 325, '', {
      fontFamily: FONT, fontSize: '20px', color: '#1B1712', align: 'center', wordWrap: { width: 660, useAdvancedWrap: true }, lineSpacing: 8,
    }).setOrigin(0.5).setDepth(1011).setVisible(false);
    this.overlayButton = this.add.text(640, 505, '', {
      fontFamily: FONT, fontSize: '22px', color: '#E7DFCC', backgroundColor: '#1B1712', padding: { x: 24, y: 10 },
    }).setOrigin(0.5).setDepth(1011).setVisible(false).setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.confirmPanelAction());

    this.uiObjects.push(
      this.topHud, this.objectiveHud, this.cardHud, this.bossHud, this.hintHud,
      cardsBtn, inspectBtn, journalBtn, audioBtn, retryBtn, pauseBtn,
      this.touchBackdrop,
      this.overlayBox, this.overlayTitle, this.overlayBody, this.overlayButton,
      ...this.controls.getDisplayObjects(),
    );
  }

  private refreshHud(): void {
    this.objectiveHud.setText(this.runtime.currentObjectiveText());
    const snap = this.cardRun.snapshot();
    const draftReady = this.cardRun.eligibleDraftNode(this.runtime.committedFacts) !== null;
    this.cardHud.setText(`心诀 ${snap.equipped.length}/3${draftReady ? ' · 可选' : ''}${snap.rerolls ? ` · 换签${snap.rerolls}` : ''}`);
    if (this.runtime.phase === 'combat' && this.activeEnemy && this.runtime.activeEncounterId) {
      const name = this.spec.graybox.labels[this.runtime.activeEncounterId] ?? this.runtime.activeEncounterId;
      const phaseLabel = this.activeEnemy.getAttackPhase();
      const bossExtra = this.finalBoss ? ` ｜ ${this.finalBoss.currentPhase.label}` : '';
      this.bossHud.setText(`交手中 · ${name}${bossExtra}（状态：${this.activeEnemy.getState()} / ${phaseLabel}）`).setVisible(true);
    } else {
      this.bossHud.setVisible(false);
    }
    if (this.hintText) this.hintHud.setText(this.hintText).setVisible(true);
    else this.hintHud.setVisible(false);
  }
}
