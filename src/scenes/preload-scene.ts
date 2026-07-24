import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { commonAssets } from '@/data/common';
import mapHuanlanShrineInkData from '@/data/map_huanlan_shrine_ink.json';

/** 故事序幕文字（占位）—— 最终文案定稿后替换此数组。 */
const STORY_LINES = [
  '乱世离乱，江湖路远。',
  '侠者游走于生死之间。',
  '刀出无归，人去无还。',
  '此门入，无退路。',
  '——踏入者，自知。',
] as const;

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

  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload(): void {
    const { width, height } = GAME_CONFIG;
    const byName = new Map(commonAssets.map((a) => [a.name, a.url]));

    // 角色立绘
    this.load.image('char_wugui_armed', byName.get('char_wugui_armed')!);
    this.load.image('char_grunt_armed', byName.get('char_grunt_armed')!);

    // 场景底图
    this.load.image('map_huanlan_shrine_ink', mapHuanlanShrineInkData.url);

    // 武器
    for (const id of WEAPON_IDS) {
      const url = byName.get(`prop_${id}`);
      if (url) this.load.image(`wpn_${id}`, url);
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

    this.load.on('progress', (v: number) => {
      this.progressBar.clear().fillStyle(0x9e6b3c, 1).fillRect(barX, barY, barW * v, barH);
    });

    this.load.on('complete', () => {
      this.loadDone = true;
      this.tryTransition();
    });
  }

  create(): void {
    const { width, height } = GAME_CONFIG;

    // 焦墨底色
    this.add.rectangle(0, 0, width, height, 0x1b1712).setOrigin(0).setDepth(0);

    // 加载提示文字
    this.add
      .text(GAME_CONFIG.width * 0.15, GAME_CONFIG.height - 64, '加载中…', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#6E655A',
      })
      .setDepth(20);

    // 开发阶段：任意点击立即跳过序幕进入游戏
    if (import.meta.env.DEV) {
      const skipHint = this.add
        .text(width / 2, height / 2, '点击任意处跳过（开发模式）', {
          fontFamily: 'monospace',
          fontSize: '14px',
          color: '#6E655A',
        })
        .setOrigin(0.5)
        .setDepth(30);
      this.input.once(Phaser.Input.Events.POINTER_DOWN, () => {
        skipHint.destroy();
        this.scene.start('BattleScene');
      });
    }

    // 等第一帧渲染后开始文字序列（留200ms让进度条先出现）
    this.time.delayedCall(200, () => this.revealNextLine());
  }

  /** 逐行淡入故事文字；全部展示后标记 textDone 并尝试过渡。 */
  private revealNextLine(): void {
    if (this.lineIndex >= STORY_LINES.length) {
      this.textDone = true;
      this.tryTransition();
      return;
    }

    const { width, height } = GAME_CONFIG;
    const totalH = STORY_LINES.length * 48;
    const startY = (height - totalH) / 2 - 24;
    const y = startY + this.lineIndex * 48;

    const txt = this.add
      .text(width / 2, y, STORY_LINES[this.lineIndex], {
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
    if (!this.loadDone || !this.textDone) return;

    this.time.delayedCall(900, () => {
      this.cameras.main.fadeOut(700, 27, 23, 18);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('BattleScene');
      });
    });
  }
}
