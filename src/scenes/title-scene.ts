import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { getCommonAssetUrl } from '@/data/common';
import { getGameSession } from '@/gameplay/level/game-session';
import { ChapterMenus } from './components/chapter-menus';

/**
 * TitleScene —— 水墨风主标题画面。
 *
 * 正式入口默认进入新版十章水墨战役（CampaignStoryScene / 十章 ChapterSelectScene），
 * 同时保留「旧版 24 场试玩」作为二级入口，旧版 BattleScene 与 V1 存档原样保留。
 */
export class TitleScene extends Phaser.Scene {
  private menus?: ChapterMenus;
  private menuLabels: string[] = [];
  constructor() {
    super({ key: 'TitleScene' });
  }

  preload(): void {
    const url = getCommonAssetUrl('hud_start_screen');
    if (url !== undefined && !this.textures.exists('title_bg')) {
      this.load.image('title_bg', url);
    }
  }

  create(): void {
    const { width, height } = GAME_CONFIG;
    const cx = width / 2;
    this.menus = new ChapterMenus(this);

    // 背景图 — cover 模式填满画布；素材不可用时仍保留焦墨底。
    if (this.textures.exists('title_bg')) {
      const bg = this.add.image(cx, height / 2, 'title_bg').setDepth(0);
      const scaleToFill = Math.max(width / bg.width, height / bg.height);
      bg.setScale(scaleToFill);
    }

    // 半透明墨色蒙版，提升文字可读性
    this.add
      .rectangle(0, 0, width, height, 0x1b1712, 0.42)
      .setOrigin(0)
      .setDepth(1);

    // 主标题「无归」
    this.add
      .text(cx, height / 2 - 138, '无归', {
        fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
        fontSize: '112px',
        color: '#E7DFCC',
        stroke: '#1b1712',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(2);

    // 副标
    this.add
      .text(cx, height / 2 - 36, '刀出无归，人去无还', {
        fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
        fontSize: '22px',
        color: '#E7DFCC',
        stroke: '#1b1712',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(2);

    // 分隔线（朱砂横线）
    this.add
      .graphics()
      .setDepth(2)
      .lineStyle(1, 0xa6231a, 0.45)
      .lineBetween(cx - 180, height / 2, cx + 180, height / 2);

    const { progress, campaignProgress } = getGameSession(this.registry);
    const campaignCompleted = campaignProgress.getCompletedChapterIds().length;
    const codexCount = campaignProgress.getCodexCardIds().length;
    const continueId = campaignProgress.getContinueChapterId();
    let transitioning = false;
    const showCatalog = (): void => this.menus?.showCampaignCodex(campaignProgress.getCodexCardIds(), () => this.menus?.hide());
    const menuItems: { label: string; active: boolean; modal?: boolean; action?: () => void }[] = [
      {
        label: campaignCompleted > 0 ? '继续十章新篇' : '开始十章新篇',
        active: true,
        action: () => this.scene.start('CampaignStoryScene', { chapterId: continueId }),
      },
      {
        label: '十章卷宗选择',
        active: true,
        action: () => this.scene.start('ChapterSelectScene', { mode: 'campaign', selectedLevelId: continueId }),
      },
      { label: `心诀图鉴 · C（${codexCount}/40）`, active: true, modal: true, action: showCatalog },
      {
        label: '旧版 24 场试玩',
        active: true,
        action: () => this.scene.start('ChapterSelectScene', { mode: 'legacy', selectedLevelId: progress.getContinueLevelId() }),
      },
    ];
    this.menuLabels = menuItems.map((m) => m.label);

    menuItems.forEach(({ label, active, action, modal }, i) => {
      const y = height / 2 + 48 + i * 52;
      const color = i === 3 ? '#B9AE9C' : (active ? '#E7DFCC' : '#6E655A');
      const fontSize = i === 3 ? '22px' : '28px';

      const txt = this.add
        .text(cx, y, label, {
          fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
          fontSize,
          color,
        })
        .setOrigin(0.5)
        .setDepth(2);

      if (!active) return;

      txt.setInteractive({ useHandCursor: true });
      txt.on('pointerover', () => {
        txt.setColor('#A6231A');
        txt.setFontSize(i === 3 ? 24 : 30);
      });
      txt.on('pointerout', () => {
        txt.setColor(color);
        txt.setFontSize(i === 3 ? 22 : 28);
      });
      txt.on('pointerdown', () => {
        if (transitioning || action === undefined) return;
        if (modal) { action(); return; }
        transitioning = true;
        txt.setColor('#6e655a');
        this.cameras.main.fadeOut(400, 27, 23, 18);
        this.cameras.main.once('camerafadeoutcomplete', () => {
          action();
        });
      });
    });

    this.add
      .text(cx, height - 30, `十章水墨新篇 · 40 Boss · 40 心诀　｜　卷宗 ${campaignCompleted}/10　｜　图鉴 ${codexCount}/40`, {
        fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
        fontSize: '15px',
        color: '#E7DFCC',
        stroke: '#1b1712',
        strokeThickness: 2,
      })
      .setOrigin(0.5)
      .setDepth(2);

    // 钤印签名（左下角，避开背景印章）
    this.add
      .text(92, height - 28, '无归 · 水墨十章', {
        fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
        fontSize: '13px',
        color: '#E7DFCC',
        stroke: '#1b1712',
        strokeThickness: 2,
      })
      .setDepth(2);

    // 入场淡入
    this.cameras.main.fadeIn(700, 27, 23, 18);
    const keyboard = (event: KeyboardEvent): void => {
      if (event.repeat || transitioning) return;
      if (this.menus?.container.visible) { this.menus.handleKey(event); return; }
      if (event.code === 'KeyC') showCatalog();
      else if (event.code === 'Enter') { transitioning = true; menuItems[0].action?.(); }
    };
    this.input.keyboard?.on('keydown', keyboard);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off('keydown', keyboard));
  }

  /** 开发构建只读观察图鉴与主菜单状态。 */
  inspectionSnapshot(): object {
    const { campaignProgress } = getGameSession(this.registry);
    return {
      menus: this.menus?.snapshot() ?? null,
      menuLabels: this.menuLabels,
      campaignCompleted: campaignProgress.getCompletedChapterIds().length,
      codexCount: campaignProgress.getCodexCardIds().length,
      continueChapterId: campaignProgress.getContinueChapterId(),
    };
  }
}
