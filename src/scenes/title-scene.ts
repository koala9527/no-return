import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { getCommonAssetUrl } from '@/data/common';
import { getGameSession } from '@/gameplay/level/game-session';
import { DEFAULT_LEVEL_ID } from '@/config/level-config';
import { ChapterMenus } from './components/chapter-menus';

/**
 * TitleScene —— 水墨风主标题画面。
 *
 * 「开始/继续」进入当前进度，「章节选择」打开卷宗，再经 PreloadScene 进入 BattleScene。
 * 背景图复用 capybara 生成的 HUD 起始画面；
 * 菜单以 Phaser.Text 实现，不依赖 HTML overlay，保持纯 Phaser 架构。
 */
export class TitleScene extends Phaser.Scene {
  private menus?: ChapterMenus;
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
      .text(cx, height / 2 - 130, '无归', {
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
      .text(cx, height / 2 - 28, '刀出无归，人去无还', {
        fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
        fontSize: '22px',
        color: '#9E6B3C',
      })
      .setOrigin(0.5)
      .setDepth(2);

    // 分隔线（朱砂横线）
    this.add
      .graphics()
      .setDepth(2)
      .lineStyle(1, 0xa6231a, 0.45)
      .lineBetween(cx - 180, height / 2 + 8, cx + 180, height / 2 + 8);

    const { progress } = getGameSession(this.registry);
    const completedCount = progress.getLevelStates().filter((state) => state.isCompleted).length;
    let transitioning = false;
    const showCatalog = (): void => this.menus?.showCatalog(() => this.menus?.hide());
    const menuItems: { label: string; active: boolean; modal?: boolean; action?: () => void }[] = [
      {
        label: completedCount > 0 ? '继续游戏' : '开始游戏',
        active: true,
        action: () => this.scene.start('PreloadScene', { levelId: progress.getContinueLevelId() }),
      },
      {
        label: '章节选择',
        active: true,
        action: () => this.scene.start('ChapterSelectScene', { selectedLevelId: progress.getContinueLevelId() }),
      },
    ];
    if (completedCount > 0) menuItems.push({
      label: '重玩第一章 · 五分钟', active: true,
      action: () => this.scene.start('PreloadScene', { levelId: DEFAULT_LEVEL_ID }),
    });
    menuItems.push({ label: '心诀图鉴 · C', active: true, modal: true, action: showCatalog });

    menuItems.forEach(({ label, active, action, modal }, i) => {
      const y = height / 2 + 58 + i * 54;
      const color = active ? '#E7DFCC' : '#6E655A';

      const txt = this.add
        .text(cx, y, label, {
          fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
          fontSize: '28px',
          color,
        })
        .setOrigin(0.5)
        .setDepth(2);

      if (!active) return;

      txt.setInteractive({ useHandCursor: true });
      txt.on('pointerover', () => {
        txt.setColor('#A6231A');
        txt.setFontSize(30);
      });
      txt.on('pointerout', () => {
        txt.setColor('#E7DFCC');
        txt.setFontSize(28);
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
      .text(cx, height - 30, `首章约 5 分钟 · 六段山道 · 组合心诀 · 三处彩蛋　｜　卷宗 ${completedCount}/6`, {
        fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
        fontSize: '14px',
        color: '#6E655A',
      })
      .setOrigin(0.5)
      .setDepth(2);

    // 钤印签名（左下角，art-bible 约定位）
    this.add
      .text(24, height - 28, 'Claude Code Game Studios', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#9E6B3C',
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

  /** 开发构建只读观察图鉴状态。 */
  inspectionSnapshot(): object { return { menus: this.menus?.snapshot() ?? null }; }
}
