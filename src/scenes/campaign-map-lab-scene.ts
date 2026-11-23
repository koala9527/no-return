import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { ANIMATION_CONFIG } from '@/config/animation-config';
import { CHAPTER_ONE_GRAYBOX } from '@/config/chapter-one-graybox';
import { directionRow } from '@/gameplay/animation/action-choreography';
import { stepGrayboxActor, validateGrayboxSpec } from '@/gameplay/level/campaign-graybox';
import { KeyboardEventGate } from '@/gameplay/input/keyboard-event-gate';
import type { AABB, Vec2 } from '@/gameplay/collision/types';

const PAPER = 0xe7dfcc, INK = 0x1b1712, PALE = 0x6e655a, OCHRE = 0x9e6b3c;
const FONT = '"STKaiti", "KaiTi", "SimSun", serif';
const INSPECT_DISTANCE = 180;
const CONTROL_POINTS = {
  up: { x: 152, y: 571 }, down: { x: 152, y: 679 },
  left: { x: 64, y: 625 }, right: { x: 240, y: 625 },
  reset: { x: 918, y: 650 }, overview: { x: 1060, y: 650 }, back: { x: 1190, y: 650 },
  inspect: { x: 740, y: 650 },
};
const contains = (rect: AABB, point: Vec2): boolean => point.x >= rect.x && point.y >= rect.y
  && point.x <= rect.x + rect.width && point.y <= rect.y + rect.height;

/** 独立的故事空间灰盒；只验证游走和对白，不结算战斗、奖励或持久进度。 */
export class CampaignMapLabScene extends Phaser.Scene {
  private readonly spec = CHAPTER_ONE_GRAYBOX;
  private position: Vec2 = { ...CHAPTER_ONE_GRAYBOX.playerStart };
  private readonly keys = new Set<string>();
  private readonly heldPointers = new Map<number, Vec2>();
  private readonly visited = new Set<string>();
  private readonly worldObjects: Phaser.GameObjects.GameObject[] = [];
  private readonly uiObjects: Phaser.GameObjects.GameObject[] = [];
  private readonly mapLabels: Phaser.GameObjects.Text[] = [];
  private player!: Phaser.GameObjects.Sprite;
  private playerMark!: Phaser.GameObjects.Arc;
  private status!: Phaser.GameObjects.Text;
  private detail!: Phaser.GameObjects.Text;
  private dialoguePaper!: Phaser.GameObjects.Rectangle;
  private dialogueText!: Phaser.GameObjects.Text;
  private dialogue: string[] | null = null;
  private mode: 'follow' | 'overview' = 'follow';
  private ready = false;
  private walkTime = 0;
  private facing: Vec2 = { x: 0, y: -1 };

  constructor() { super({ key: 'CampaignMapLabScene' }); }

  /** 直接进入灰盒也会自行加载既有角色方向动作表。 */
  preload(): void {
    if (!this.textures.exists('fighter_directional')) {
      this.load.spritesheet('fighter_directional', '/art/actors/player/sheet-transparent.png', {
        frameWidth: ANIMATION_CONFIG.avatar.frameSizePx, frameHeight: ANIMATION_CONFIG.avatar.frameSizePx,
      });
    }
  }

  /** 创建原生世界几何、人物与不随世界相机缩放的操作层。 */
  create(): void {
    const issues = validateGrayboxSpec(this.spec);
    if (issues.length) throw new Error(`故事灰盒配置无效：${issues.map(issue => issue.message).join('；')}`);
    this.position = { ...this.spec.playerStart };
    this.keys.clear(); this.heldPointers.clear(); this.visited.clear();
    this.worldObjects.length = 0; this.uiObjects.length = 0; this.mapLabels.length = 0;
    this.dialogue = null; this.mode = 'follow'; this.walkTime = 0;
    this.cameras.main.setBackgroundColor(PAPER);
    this.drawWorld();
    const cfg = ANIMATION_CONFIG.avatar;
    this.playerMark = this.add.circle(this.position.x, this.position.y, this.spec.chapter.map.actorRadius + 8)
      .setStrokeStyle(3, OCHRE).setFillStyle(PAPER, 0.8).setDepth(8990);
    this.player = this.add.sprite(this.position.x, this.position.y, 'fighter_directional', 12)
      .setOrigin(0.5, cfg.feetYPx / cfg.frameSizePx).setScale(cfg.displayScale).setDepth(9000);
    this.worldObjects.push(this.playerMark, this.player);
    this.drawHud();
    const uiCamera = this.cameras.add(0, 0, GAME_CONFIG.width, GAME_CONFIG.height);
    this.cameras.main.ignore(this.uiObjects);
    uiCamera.ignore(this.worldObjects);
    this.setMode('follow');
    this.bindInput();
    this.ready = true;
    this.observeLocation();
    this.refreshHud();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.ready = false; this.keys.clear(); this.heldPointers.clear(); });
  }

  /** 仅由真实键盘和触控输入推进，碰撞与世界边界使用独立纯数据逻辑。 */
  update(_time: number, deltaMs: number): void {
    if (!this.ready || this.dialogue) return;
    const input = { x: 0, y: 0 };
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) input.x--;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) input.x++;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) input.y--;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) input.y++;
    for (const held of this.heldPointers.values()) { input.x += held.x; input.y += held.y; }
    const next = stepGrayboxActor(this.spec, this.position, input, deltaMs);
    const moving = next.x !== this.position.x || next.y !== this.position.y;
    if (moving) { this.facing = { x: next.x - this.position.x, y: next.y - this.position.y }; this.walkTime += deltaMs; }
    this.position = next;
    this.player.setPosition(next.x, next.y).setFrame(directionRow(this.facing) * 4 + (moving ? Math.floor(this.walkTime / 160) % 2 : 0));
    this.playerMark.setPosition(next.x, next.y);
    this.observeLocation();
    this.refreshHud();
  }

  /** 返回深复制的只读证据；不存在写入位置、完成战斗或跳过路线的测试入口。 */
  inspectionSnapshot(): object {
    const chapter = this.spec.chapter;
    return JSON.parse(JSON.stringify({
      scene: 'CampaignMapLabScene', ready: this.ready, mode: this.mode, mapId: chapter.map.id,
      player: { position: this.position }, playerStart: this.spec.playerStart, moveSpeed: this.spec.moveSpeed,
      worldBounds: chapter.map.worldBounds, actorRadius: chapter.map.actorRadius,
      obstacles: chapter.map.collisions, hazards: chapter.map.hazards,
      locations: chapter.locations, routes: chapter.routes, entryLocationId: chapter.entryLocationId,
      exitLocationId: chapter.exitLocationId, exit: this.spec.exit, checkpoints: chapter.checkpoints,
      encounters: chapter.encounters.map(encounter => ({ ...encounter, name: this.nameFor(encounter.id) })),
      npcSpawns: this.spec.npcSpawns, labels: this.spec.labels,
      visitedLocationIds: [...this.visited], nearbyEncounterId: this.nearbyEncounter()?.id ?? null,
      nearbyNpcId: this.nearbyNpc()?.id ?? null, dialogue: this.dialogue, controls: CONTROL_POINTS,
    }));
  }

  private drawWorld(): void {
    const { chapter } = this.spec;
    const gfx = this.add.graphics();
    this.worldObjects.push(gfx);
    const bounds = chapter.map.worldBounds;
    gfx.lineStyle(10, PALE, 0.5).strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
    for (const location of chapter.locations) {
      const box = location.bounds;
      gfx.fillStyle(PAPER, 1).fillRect(box.x, box.y, box.width, box.height);
      gfx.lineStyle(3, PALE, 0.5).strokeRect(box.x, box.y, box.width, box.height);
      this.worldLabel(box.x + box.width / 2, box.y + 70, this.nameFor(location.id));
    }
    for (const route of chapter.routes) {
      gfx.lineStyle(chapter.map.actorRadius * 6, OCHRE, 0.12);
      gfx.beginPath();
      route.points.forEach((point, index) => index ? gfx.lineTo(point.x, point.y) : gfx.moveTo(point.x, point.y));
      gfx.strokePath();
    }
    for (const box of chapter.map.collisions) {
      gfx.fillStyle(INK, 0.7).fillRect(box.x, box.y, box.width, box.height);
      gfx.lineStyle(4, INK, 0.9).strokeRect(box.x, box.y, box.width, box.height);
    }
    for (const encounter of chapter.encounters) {
      const box = encounter.trigger;
      gfx.lineStyle(3, OCHRE, 0.6).strokeRect(box.x, box.y, box.width, box.height);
      gfx.lineStyle(4, INK).strokeCircle(encounter.spawn.x, encounter.spawn.y, 35);
      this.worldLabel(encounter.spawn.x, encounter.spawn.y - 100, `${this.nameFor(encounter.id)} · ${encounter.role === 'boss' ? '决战' : '交手'}`);
    }
    for (const checkpoint of chapter.checkpoints) {
      gfx.lineStyle(4, PALE).strokeCircle(checkpoint.position.x, checkpoint.position.y, 34);
      this.worldLabel(checkpoint.position.x, checkpoint.position.y + 70, '歇脚处');
    }
    for (const npc of this.spec.npcSpawns) {
      const available = npc.prerequisiteFacts.every(fact => chapter.initialFacts.includes(fact));
      const sprite = this.add.sprite(npc.position.x, npc.position.y, 'fighter_directional', 0)
        .setOrigin(0.5, ANIMATION_CONFIG.avatar.feetYPx / ANIMATION_CONFIG.avatar.frameSizePx)
        .setAlpha(available ? 0.7 : 0.25).setDepth(npc.position.y);
      this.worldObjects.push(sprite);
      this.worldLabel(npc.position.x, npc.position.y + 90, `${npc.name}${available ? '' : ' · 待剧情'}`);
    }
    gfx.lineStyle(5, OCHRE).strokeCircle(this.spec.exit.x, this.spec.exit.y, 65);
    this.worldLabel(this.spec.exit.x, this.spec.exit.y + 100, '离山出口');
  }

  private worldLabel(x: number, y: number, text: string): void {
    const label = this.add.text(x, y, text, { fontFamily: FONT, fontSize: '28px', color: '#1B1712',
      backgroundColor: '#E7DFCC', padding: { x: 7, y: 3 } }).setOrigin(0.5).setDepth(100);
    this.worldObjects.push(label); this.mapLabels.push(label);
  }

  private drawHud(): void {
    const paper = this.add.graphics().fillStyle(PAPER, 0.98).fillRect(0, 0, 1280, 110).fillRect(0, 535, 1280, 185);
    paper.lineStyle(1, PALE, 0.6).lineBetween(24, 109, 1256, 109).lineBetween(24, 535, 1256, 535);
    this.uiObjects.push(paper);
    this.hudText(24, 13, '血夜 · 故事空间灰盒', 29);
    this.hudText(24, 53, 'WASD / 方向键行走　F / E 看开场白　Enter 收起　R 归位　M 全图　Esc 返回', 19);
    this.status = this.hudText(24, 82, '', 16);
    this.detail = this.hudText(320, 564, '', 20);
    this.hudText(320, 596, '墙体为实碰撞，门洞可通行；细框为剧情触发区。', 18);
    this.hudText(320, 681, '本场景验证布局与对白；战斗、奖励和存档仍由后续样板接入。', 16);
    this.touchButton('上', CONTROL_POINTS.up, { x: 0, y: -1 });
    this.touchButton('下', CONTROL_POINTS.down, { x: 0, y: 1 });
    this.touchButton('左', CONTROL_POINTS.left, { x: -1, y: 0 });
    this.touchButton('右', CONTROL_POINTS.right, { x: 1, y: 0 });
    this.touchButton('归位 R', CONTROL_POINTS.reset, () => this.resetActor());
    this.touchButton('全图 M', CONTROL_POINTS.overview, () => this.setMode(this.mode === 'follow' ? 'overview' : 'follow'));
    this.touchButton('返回', CONTROL_POINTS.back, () => this.scene.start('TitleScene'));
    this.touchButton('对白 F', CONTROL_POINTS.inspect, () => this.inspectNearby());
    this.dialoguePaper = this.add.rectangle(640, 327, 1010, 320, PAPER, 0.99).setStrokeStyle(1, PALE).setVisible(false);
    this.dialogueText = this.hudText(180, 200, '', 26).setWordWrapWidth(920, true).setVisible(false);
    this.uiObjects.push(this.dialoguePaper);
  }

  private hudText(x: number, y: number, text: string, fontSize: number): Phaser.GameObjects.Text {
    const item = this.add.text(x, y, text, { fontFamily: FONT, fontSize: `${fontSize}px`, color: '#1B1712', lineSpacing: 8 });
    this.uiObjects.push(item); return item;
  }

  private touchButton(label: string, point: Vec2, action: Vec2 | (() => void)): void {
    const text = this.hudText(point.x, point.y, label, label.length > 2 ? 22 : 27).setOrigin(0.5);
    const zone = this.add.zone(point.x, point.y, label.length > 2 ? 130 : 80, 60).setInteractive({ useHandCursor: true });
    this.uiObjects.push(zone);
    zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (typeof action === 'function') action();
      else { this.heldPointers.set(pointer.id, action); text.setColor('#9E6B3C'); }
    });
    const release = (pointer: Phaser.Input.Pointer): void => { this.heldPointers.delete(pointer.id); text.setColor('#1B1712'); };
    zone.on('pointerup', release).on('pointerout', release);
  }

  private bindInput(): void {
    const keyboard = this.input.keyboard;
    const keyboardEvents = new KeyboardEventGate();
    const down = (event: KeyboardEvent): void => {
      if (!keyboardEvents.accept(event)) return;
      this.keys.add(event.code);
      if (event.code === 'KeyR') this.resetActor();
      else if (event.code === 'KeyM') this.setMode(this.mode === 'follow' ? 'overview' : 'follow');
      else if (event.code === 'KeyF' || event.code === 'KeyE') this.inspectNearby();
      else if (event.code === 'Enter') this.closeDialogue();
      else if (event.code === 'Escape') this.scene.start('TitleScene');
    };
    const up = (event: KeyboardEvent): void => { this.keys.delete(event.code); };
    const release = (pointer: Phaser.Input.Pointer): void => { this.heldPointers.delete(pointer.id); };
    const blur = (): void => { this.keys.clear(); this.heldPointers.clear(); };
    keyboard?.on('keydown', down).on('keyup', up);
    this.input.on('pointerup', release); this.game.events.on(Phaser.Core.Events.BLUR, blur);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard?.off('keydown', down).off('keyup', up);
      this.input.off('pointerup', release); this.game.events.off(Phaser.Core.Events.BLUR, blur);
    });
  }

  private setMode(mode: 'follow' | 'overview'): void {
    this.mode = mode;
    const world = this.spec.chapter.map.worldBounds;
    const camera = this.cameras.main;
    camera.setViewport(0, 110, GAME_CONFIG.width, 425).stopFollow();
    const zoom = mode === 'overview' ? Math.min((GAME_CONFIG.width - 70) / world.width, 385 / world.height) : 0.85;
    camera.setZoom(zoom);
    if (mode === 'overview') camera.centerOn(world.x + world.width / 2, world.y + world.height / 2);
    else camera.startFollow(this.player, false, 1, 1);
    for (const label of this.mapLabels) label.setScale(mode === 'overview' ? 0.48 / zoom : 1);
    this.playerMark.setRadius(mode === 'overview' ? 6 / zoom : this.spec.chapter.map.actorRadius + 8);
  }

  private resetActor(): void {
    this.position = { ...this.spec.playerStart }; this.keys.clear(); this.heldPointers.clear();
    this.player.setPosition(this.position.x, this.position.y); this.playerMark.setPosition(this.position.x, this.position.y);
    this.closeDialogue(); this.observeLocation(); this.refreshHud();
  }

  private observeLocation(): void {
    for (const location of this.spec.chapter.locations) if (contains(location.bounds, this.position)) this.visited.add(location.id);
  }

  private nearbyEncounter() {
    return this.spec.chapter.encounters.find(encounter => contains(encounter.trigger, this.position));
  }

  private nearbyNpc() {
    return this.spec.npcSpawns.find(npc => npc.prerequisiteFacts.every(fact => this.spec.chapter.initialFacts.includes(fact))
      && Math.hypot(npc.position.x - this.position.x, npc.position.y - this.position.y) <= INSPECT_DISTANCE);
  }

  private inspectNearby(): void {
    if (this.dialogue) { this.closeDialogue(); return; }
    const encounter = this.nearbyEncounter(), npc = this.nearbyNpc();
    const lines = encounter ? this.spec.chapter.dialogues.find(item => item.id === encounter.dialogueId)?.lines : npc?.lines;
    if (!lines) return;
    const title = encounter ? this.nameFor(encounter.id) : npc!.name;
    this.dialogue = [...lines]; this.keys.clear(); this.heldPointers.clear();
    this.dialoguePaper.setVisible(true);
    this.dialogueText.setText(`${title}\n\n${lines.join('\n')}\n\nEnter / 点「对白」收起`).setVisible(true).setDepth(2001);
    this.dialoguePaper.setDepth(2000);
  }

  private closeDialogue(): void { this.dialogue = null; this.dialoguePaper.setVisible(false); this.dialogueText.setVisible(false); }
  private nameFor(id: string): string { return this.spec.labels[id] ?? id; }

  private refreshHud(): void {
    const place = this.spec.chapter.locations.find(location => contains(location.bounds, this.position));
    this.status.setText(`${this.mode === 'follow' ? '随行' : '全图'} · ${place ? this.nameFor(place.id) : '院落间山路'} · 坐标 ${Math.round(this.position.x)}, ${Math.round(this.position.y)} · 已到 ${this.visited.size}/${this.spec.chapter.locations.length} 处`);
    const encounter = this.nearbyEncounter(), npc = this.nearbyNpc();
    this.detail.setText(encounter ? `临近 ${this.nameFor(encounter.id)} · 按 F 看开场白`
      : npc ? `临近 ${npc.name} · 按 F 交谈` : '沿淡赭主路寻找山门、经阁、钟楼与正殿。');
  }
}
