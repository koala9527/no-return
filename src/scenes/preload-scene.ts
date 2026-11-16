import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { commonAssets } from '@/data/common';
import { DEFAULT_LEVEL_ID, getLevelConfig } from '@/config/level-config';
import type { LevelConfig } from '@/gameplay/level/types';
import { SHRINE_PROP_ASSETS } from '@/config/environment-config';
import { BattlePanels } from './components/battle-panels';

interface PreloadSceneData {
  levelId?: string;
}

const WEAPON_IDS = ['long_saber', 'short_knife', 'dual_blades', 'spear', 'heavy_saber'] as const;

/**
 * PreloadScene —— 资源预加载 + 故事序幕。
 *
 * - preload(): 后台加载 BattleScene 所有素材（角色、武器、地图）。
 * - create():  逐行淡入故事文字，底部进度条实时更新。
 * - 加载完成 AND 文字全部展示后，淡出自动进入 BattleScene。
 *
 * 两个条件独立推进：弱网络下文字读完仍等加载；快网络下加载完
 * 等最后一行动画结束。互不阻塞，体验更流畅。
 */
export class PreloadScene extends Phaser.Scene {
  private loadDone = false;
  private textDone = false;
  private lineIndex = 0;
  private progressBar!: Phaser.GameObjects.Graphics;
  private level: LevelConfig = getLevelConfig(DEFAULT_LEVEL_ID);
  private transitionScheduled = false;
  private readonly failedKeys = new Set<string>();

  constructor() {
    super({ key: 'PreloadScene' });
  }

  init(data: PreloadSceneData): void {
    this.level = getLevelConfig(data?.levelId);
    this.loadDone = false;
    this.textDone = false;
    this.lineIndex = 0;
    this.transitionScheduled = false;
    this.failedKeys.clear();
  }

  preload(): void {
    const { width, height } = GAME_CONFIG;
    const byName = new Map(commonAssets.map((a) => [a.name, a.url]));

    // 已通过严格 QC 的 4×4 方向动作表；替代单张 armed 立绘纸偶。
    if (!this.textures.exists('fighter_directional')) {
      this.load.spritesheet('fighter_directional', '/art/actors/player/sheet-transparent.png', {
        frameWidth: 128,
        frameHeight: 128,
      });
    }

    // 场景底图
    if (!this.textures.exists('map_huanlan_shrine_ink')) this.load.image('map_huanlan_shrine_ink', '/art/runtime/map_huanlan_shrine_ink.png');
    if (!this.textures.exists('map_blood_night')) this.load.image('map_blood_night', '/art/runtime/map_tianyue_gate.png');

    // 武器
    for (const id of WEAPON_IDS) {
      const url = byName.get(`prop_${id}`);
      if (url && !this.textures.exists(`wpn_${id}`)) this.load.image(`wpn_${id}`, url);
    }

    for (const [id, url] of Object.entries(SHRINE_PROP_ASSETS)) {
      if (!this.textures.exists(`env_${id}`)) this.load.image(`env_${id}`, url);
    }

    const battleMusic = byName.get('music_battle_ink');
    if (battleMusic && !this.cache.audio.exists('music_battle_ink')) {
      this.load.audio('music_battle_ink', battleMusic);
    }

    // 进度条底轨
    const barX = width * 0.15;
    const barY = height - 44;
    const barW = width * 0.7;
    const barH = 5;
    this.add
      .graphics()
      .fillStyle(0x3a3028, 0.55)
      .fillRect(barX - 1, barY - 1, barW + 2, barH + 2)
      .setDepth(20);

    this.progressBar = this.add.graphics().setDepth(21);

    const progress = (v: number): void => {
      this.progressBar.clear().fillStyle(0x9e6b3c, 1).fillRect(barX, barY, barW * v, barH);
    };
    const failed = (file: Phaser.Loader.File): void => { this.failedKeys.add(file.key); };
    this.load.on('progress', progress);
    this.load.on('loaderror', failed);

    const complete = (): void => {
      this.loadDone = true;
      this.tryTransition();
    };
    this.load.once('complete', complete);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.load.off('progress', progress);
      this.load.off('loaderror', failed);
      this.load.off('complete', complete);
    });
  }

  create(): void {
    const { width, height } = GAME_CONFIG;
    // Phaser 只会在本轮预加载结束后调用 create；缓存命中导致零新增文件时同样视为完成。
    this.loadDone = true;

    // 焦墨底色
    this.add.rectangle(0, 0, width, height, 0x1b1712).setOrigin(0).setDepth(0);

    if (this.failedKeys.size > 0) {
      new BattlePanels(this).show({
        seal: '候', title: '行装尚未齐备', subtitle: '部分本地资源加载失败',
        body: `请确认页面服务仍在运行，然后重试。\n\n${[...this.failedKeys].join('、')}`,
        footnote: '重试只补齐缺失资源，不会修改章节存档。',
        buttons: [
          { label: '重新加载', action: () => this.scene.restart({ levelId: this.level.id }) },
          { label: '返回标题', action: () => this.scene.start('TitleScene') },
        ],
      });
      return;
    }

    // 加载提示文字
    this.add
      .text(GAME_CONFIG.width * 0.15, GAME_CONFIG.height - 64, '行装已备 · 本地资源就绪', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#6E655A',
      })
      .setDepth(20);

    const skipHint = this.add.text(width - 185, height - 64, '启程 · Enter  ›', {
      fontFamily: 'serif', fontSize: '22px', color: '#E7DFCC', padding: { x: 12, y: 8 },
    }).setOrigin(0.5).setDepth(30).setInteractive({ useHandCursor: true });
    const skip = (): void => {
        skipHint.disableInteractive().setAlpha(0.4);
        this.textDone = true;
        this.lineIndex = Number.MAX_SAFE_INTEGER;
        this.tryTransition();
    };
    skipHint.once('pointerdown', skip);
    this.input.keyboard?.once('keydown-ENTER', skip);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown-ENTER', skip));

    // 等第一帧渲染后开始文字序列（留200ms让进度条先出现）
    this.time.delayedCall(200, () => this.revealNextLine());
    this.tryTransition();
  }

  /** 逐行淡入故事文字；全部展示后标记 textDone 并尝试过渡。 */
  private revealNextLine(): void {
    const storyLines = [
      `${this.level.chapterLabel} · ${this.level.title}`,
      ...this.level.intro,
      '刀出无归，人去无还。',
    ];
    if (this.lineIndex >= storyLines.length) {
      this.textDone = true;
      this.tryTransition();
      return;
    }

    const { width, height } = GAME_CONFIG;
    const totalH = storyLines.length * 48;
    const startY = (height - totalH) / 2 - 24;
    const y = startY + this.lineIndex * 48;

    const txt = this.add
      .text(width / 2, y, storyLines[this.lineIndex], {
        fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
        fontSize: '26px',
        color: '#E7DFCC',
        stroke: '#1b1712',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setAlpha(0)
      .setDepth(5);

    this.lineIndex += 1;

    this.tweens.add({
      targets: txt,
      alpha: 1,
      duration: 900,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.time.delayedCall(650, () => this.revealNextLine());
      },
    });
  }

  /** 加载 AND 文字均完成后，延迟淡出进入 BattleScene。 */
  private tryTransition(): void {
    if (!this.loadDone || !this.textDone || this.transitionScheduled || this.failedKeys.size > 0) return;
    this.transitionScheduled = true;

    this.time.delayedCall(900, () => {
      this.cameras.main.fadeOut(700, 27, 23, 18);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('BattleScene', { levelId: this.level.id });
      });
    });
  }
}
