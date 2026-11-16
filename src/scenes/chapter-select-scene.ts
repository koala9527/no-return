import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { LEVEL_CONFIGS } from '@/config/level-config';
import { getCommonAssetUrl } from '@/data/common';
import { LevelProgressStore } from '@/gameplay/level/level-progress';
import { getGameSession } from '@/gameplay/level/game-session';
import type { LevelSelectState } from '@/gameplay/level/types';

interface ChapterSelectData {
  selectedLevelId?: string;
}

const COLORS = {
  ink: 0x1b1712,
  soot: 0x302820,
  faded: 0x6e655a,
  paper: 0xe7dfcc,
  cinnabar: 0xa6231a,
} as const;

/** 六章卷轴式选关场景。 */
export class ChapterSelectScene extends Phaser.Scene {
  private progress!: LevelProgressStore;
  private selectedIndex = 0;
  private preferredLevelId: string | undefined;
  private cards: Phaser.GameObjects.Container[] = [];
  private detailTitle!: Phaser.GameObjects.Text;
  private detailCopy!: Phaser.GameObjects.Text;
  private transitioning = false;

  constructor() {
    super({ key: 'ChapterSelectScene' });
  }

  init(data: ChapterSelectData): void {
    this.preferredLevelId = data?.selectedLevelId;
  }

  preload(): void {
    const url = getCommonAssetUrl('hud_chapter_select');
    if (url !== undefined && !this.textures.exists('chapter_select_bg')) {
      this.load.image('chapter_select_bg', url);
    }
  }

  create(): void {
    this.progress = getGameSession(this.registry).progress;
    const { width, height } = GAME_CONFIG;
    const states = this.progress.getLevelStates();
    this.transitioning = false;
    const preferred = this.preferredLevelId ?? this.progress.getContinueLevelId();
    this.selectedIndex = Math.max(0, states.findIndex((state) => state.level.id === preferred));

    this.add.rectangle(0, 0, width, height, COLORS.ink).setOrigin(0);
    if (this.textures.exists('chapter_select_bg')) {
      const bg = this.add.image(width / 2, height / 2, 'chapter_select_bg');
      const scale = Math.max(width / bg.width, height / bg.height);
      bg.setScale(scale).setAlpha(0.78);
    }
    this.add.rectangle(0, 0, width, height, COLORS.ink, 0.34).setOrigin(0);

    this.add.text(64, 42, '江湖卷宗', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '42px',
      color: '#E7DFCC',
    });
    this.add.text(66, 94, '择一章，赴一程', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '17px',
      color: '#9E6B3C',
    });

    const back = this.add.text(width - 54, 48, '〈 返回', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '22px',
      color: '#E7DFCC',
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    back.on('pointerover', () => back.setColor('#A6231A'));
    back.on('pointerout', () => back.setColor('#E7DFCC'));
    back.on('pointerdown', () => this.scene.start('TitleScene'));

    const startX = 198;
    const gap = 177;
    this.cards = states.map((state, index) => this.createChapterCard(state, startX + gap * index, 188, index));

    this.detailTitle = this.add.text(width / 2, 590, '', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '24px',
      color: '#E7DFCC',
    }).setOrigin(0.5);
    this.detailCopy = this.add.text(width / 2, 628, '', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '16px',
      color: '#9E6B3C',
    }).setOrigin(0.5);

    this.refreshSelection(states);
    this.input.keyboard?.on('keydown-LEFT', () => this.moveSelection(-1, states));
    this.input.keyboard?.on('keydown-RIGHT', () => this.moveSelection(1, states));
    this.input.keyboard?.on('keydown-ENTER', () => this.tryStart(states[this.selectedIndex]));
    this.input.keyboard?.on('keydown-ESC', () => this.scene.start('TitleScene'));
    this.cameras.main.fadeIn(350, 27, 23, 18);
  }

  private createChapterCard(
    state: LevelSelectState,
    x: number,
    y: number,
    index: number,
  ): Phaser.GameObjects.Container {
    const panel = this.add.graphics();
    panel.fillStyle(COLORS.paper, state.isUnlocked ? 0.88 : 0.38);
    panel.fillRect(-70, 0, 140, 350);
    panel.lineStyle(1, COLORS.soot, state.isUnlocked ? 0.58 : 0.22);
    panel.strokeRect(-70, 0, 140, 350);

    const number = this.add.text(0, 34, state.level.chapterLabel, {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '17px',
      color: state.isUnlocked ? '#302820' : '#6E655A',
    }).setOrigin(0.5);
    const title = this.add.text(0, 96, [...state.level.title].join('\n'), {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '34px',
      color: state.isUnlocked ? '#1B1712' : '#6E655A',
      align: 'center',
      lineSpacing: 8,
    }).setOrigin(0.5, 0);
    const mark = this.add.text(0, 286, state.isCompleted ? '过' : state.isUnlocked ? '启' : '封', {
      fontFamily: '"STKaiti", "KaiTi", "SimSun", serif',
      fontSize: '21px',
      color: state.isCompleted ? '#A6231A' : '#6E655A',
      backgroundColor: state.isCompleted ? '#E7DFCC' : undefined,
      padding: { x: 7, y: 5 },
    }).setOrigin(0.5);
    const card = this.add.container(x, y, [panel, number, title, mark]);
    card.setSize(140, 350).setInteractive({ useHandCursor: state.isUnlocked });
    card.setData('panel', panel);
    card.on('pointerover', () => {
      this.selectedIndex = index;
      this.refreshSelection(this.progress.getLevelStates());
    });
    card.on('pointerdown', () => this.tryStart(state));
    return card;
  }

  private moveSelection(direction: -1 | 1, states: LevelSelectState[]): void {
    this.selectedIndex = Phaser.Math.Clamp(this.selectedIndex + direction, 0, states.length - 1);
    this.refreshSelection(states);
  }

  private refreshSelection(states: LevelSelectState[]): void {
    this.cards.forEach((card, index) => {
      const panel = card.getData('panel') as Phaser.GameObjects.Graphics;
      panel.clear();
      panel.fillStyle(index === this.selectedIndex ? COLORS.paper : COLORS.paper, states[index].isUnlocked ? (index === this.selectedIndex ? 1 : 0.82) : 0.34);
      panel.fillRect(-70, 0, 140, 350);
      panel.lineStyle(index === this.selectedIndex ? 3 : 1, index === this.selectedIndex ? COLORS.cinnabar : COLORS.soot, index === this.selectedIndex ? 0.85 : 0.48);
      panel.strokeRect(-70, 0, 140, 350);
    });

    const state = states[this.selectedIndex];
    this.detailTitle.setText(`${state.level.chapterLabel} · ${state.level.title}`);
    const stage = state.level.chapter === 1 ? '可体验样板' : '开发中原型';
    this.detailCopy.setText(state.isUnlocked ? `${stage}　｜　${state.level.tagline}　｜　${state.level.objective}` : `此卷尚未解封 · ${stage}`);
  }

  private tryStart(state: LevelSelectState): void {
    if (!state.isUnlocked || this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(260, 27, 23, 18);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('PreloadScene', { levelId: state.level.id });
    });
  }
}
