import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { CAMPAIGN_CHAPTER_CATALOG, type CampaignChapterMeta } from '@/config/campaign-chapters';
import { getCommonAssetUrl } from '@/data/common';
import { LevelProgressStore } from '@/gameplay/level/level-progress';
import { getGameSession } from '@/gameplay/level/game-session';
import type { LevelSelectState } from '@/gameplay/level/types';

interface ChapterSelectData {
  mode?: 'campaign' | 'legacy';
  selectedLevelId?: string;
}

const COLORS = {
  ink: 0x1b1712,
  soot: 0x302820,
  faded: 0x6e655a,
  paper: 0xe7dfcc,
  ochre: 0x9e6b3c,
  cinnabar: 0xa6231a,
} as const;

const FONT = '"STKaiti", "KaiTi", "SimSun", serif';

/** 十章水墨卷宗选章场景（保留 `mode: 'legacy'` 兼容旧版 6 关 24 场试玩）。 */
export class ChapterSelectScene extends Phaser.Scene {
  private mode: 'campaign' | 'legacy' = 'campaign';
  private progress!: LevelProgressStore;
  private selectedIndex = 0;
  private preferredLevelId: string | undefined;
  private cards: Phaser.GameObjects.Container[] = [];
  private detailTitle!: Phaser.GameObjects.Text;
  private detailCopy!: Phaser.GameObjects.Text;
  private carryHint?: Phaser.GameObjects.Text;
  private carriedIndex = -1;
  private transitioning = false;

  constructor() {
    super({ key: 'ChapterSelectScene' });
  }

  init(data: ChapterSelectData): void {
    this.mode = data?.mode === 'legacy' ? 'legacy' : 'campaign';
    this.preferredLevelId = data?.selectedLevelId;
    this.carriedIndex = -1;
  }

  preload(): void {
    const url = getCommonAssetUrl('hud_chapter_select');
    if (url !== undefined && !this.textures.exists('chapter_select_bg')) {
      this.load.image('chapter_select_bg', url);
    }
  }

  create(): void {
    const session = getGameSession(this.registry);
    this.progress = session.progress;
    this.transitioning = false;
    this.cards = [];

    const { width, height } = GAME_CONFIG;
    this.add.rectangle(0, 0, width, height, COLORS.ink).setOrigin(0);
    if (this.textures.exists('chapter_select_bg')) {
      const bg = this.add.image(width / 2, height / 2, 'chapter_select_bg');
      const scale = Math.max(width / bg.width, height / bg.height);
      bg.setScale(scale).setAlpha(0.78);
    }
    this.add.rectangle(0, 0, width, height, COLORS.ink, 0.36).setOrigin(0);

    const back = this.add.text(width - 54, 48, '〈 返回', {
      fontFamily: FONT, fontSize: '22px', color: '#E7DFCC',
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    back.on('pointerover', () => back.setColor('#A6231A'));
    back.on('pointerout', () => back.setColor('#E7DFCC'));
    back.on('pointerdown', () => this.scene.start('TitleScene'));

    if (this.mode === 'legacy') {
      this.buildLegacyView(width);
    } else {
      this.buildCampaignView(width, height);
    }

    this.cameras.main.fadeIn(320, 27, 23, 18);
  }

  inspectionSnapshot(): object {
    const { campaignProgress } = getGameSession(this.registry);
    const chapter = this.mode === 'campaign' ? CAMPAIGN_CHAPTER_CATALOG[this.selectedIndex] : undefined;
    return {
      mode: this.mode,
      selectedIndex: this.selectedIndex,
      selectedChapterId: chapter?.id ?? null,
      chapterCount: this.mode === 'campaign' ? CAMPAIGN_CHAPTER_CATALOG.length : this.progress.getLevelStates().length,
      codexCount: campaignProgress.getCodexCardIds().length,
    };
  }

  private buildCampaignView(width: number, _height: number): void {
    const { campaignProgress } = getGameSession(this.registry);
    const completed = new Set(campaignProgress.getCompletedChapterIds());
    const codex = campaignProgress.getCodexCardIds();
    const unlockedEndCards = CAMPAIGN_CHAPTER_CATALOG
      .filter((c) => completed.has(c.id))
      .map((c) => c.endCardId);

    const preferred = this.preferredLevelId ?? campaignProgress.getContinueChapterId();
    this.selectedIndex = Math.max(0, CAMPAIGN_CHAPTER_CATALOG.findIndex((c) => c.id === preferred));

    this.add.text(64, 38, '十章卷宗', { fontFamily: FONT, fontSize: '40px', color: '#E7DFCC', stroke: '#1b1712', strokeThickness: 3 });
    this.add.text(66, 88, `择一章，赴一程　｜　已过 ${completed.size}/10　｜　图鉴 ${codex.length}/40`, {
      fontFamily: FONT, fontSize: '16px', color: '#E7DFCC', stroke: '#1b1712', strokeThickness: 2,
    });

    const toggleLegacy = this.add.text(width - 170, 48, '旧版 24 场', {
      fontFamily: FONT, fontSize: '18px', color: '#E7DFCC', stroke: '#1b1712', strokeThickness: 2,
    }).setOrigin(1, 0).setDepth(10).setInteractive({ useHandCursor: true });
    toggleLegacy.on('pointerover', () => toggleLegacy.setColor('#A6231A'));
    toggleLegacy.on('pointerout', () => toggleLegacy.setColor('#E7DFCC'));
    toggleLegacy.on('pointerdown', () => this.scene.restart({ mode: 'legacy' }));

    const cols = 5;
    const cardW = 196;
    const cardH = 166;
    const gapX = 28;
    const gapY = 24;
    const startX = (width - (cols * cardW + (cols - 1) * gapX)) / 2 + cardW / 2;
    const startY = 172;

    this.cards = CAMPAIGN_CHAPTER_CATALOG.map((meta, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);
      const unlocked = campaignProgress.isUnlocked(meta.id);
      const isDone = completed.has(meta.id);
      return this.createCampaignCard(meta, x, y, cardW, cardH, unlocked, isDone, idx);
    });

    this.detailTitle = this.add.text(width / 2, 566, '', {
      fontFamily: FONT, fontSize: '26px', color: '#E7DFCC', stroke: '#1b1712', strokeThickness: 3,
    }).setOrigin(0.5);
    this.detailCopy = this.add.text(width / 2, 608, '', {
      fontFamily: FONT, fontSize: '17px', color: '#F2ECE0', stroke: '#1b1712', strokeThickness: 2, wordWrap: { width: 980, useAdvancedWrap: true }, align: 'center',
    }).setOrigin(0.5);

    this.carryHint = this.add.text(width / 2, 654, '', {
      fontFamily: FONT, fontSize: '15px', color: '#E7DFCC', stroke: '#1b1712', strokeThickness: 2,
    }).setOrigin(0.5).setInteractive({ useHandCursor: unlockedEndCards.length > 0 });
    this.carryHint.on('pointerdown', () => {
      if (!unlockedEndCards.length) return;
      this.carriedIndex = this.carriedIndex + 1 >= unlockedEndCards.length ? -1 : this.carriedIndex + 1;
      this.refreshCarryHint(unlockedEndCards);
    });
    this.refreshCarryHint(unlockedEndCards);

    this.refreshCampaignSelection(completed, (id) => campaignProgress.isUnlocked(id));

    const move = (delta: number): void => {
      this.selectedIndex = Phaser.Math.Clamp(this.selectedIndex + delta, 0, CAMPAIGN_CHAPTER_CATALOG.length - 1);
      this.refreshCampaignSelection(completed, (id) => campaignProgress.isUnlocked(id));
    };
    const onLeft = (): void => move(-1);
    const onRight = (): void => move(1);
    const onUp = (): void => move(-5);
    const onDown = (): void => move(5);
    const onTab = (event: KeyboardEvent): void => {
      event.preventDefault();
      if (!unlockedEndCards.length) return;
      this.carriedIndex = this.carriedIndex + 1 >= unlockedEndCards.length ? -1 : this.carriedIndex + 1;
      this.refreshCarryHint(unlockedEndCards);
    };
    const onEnter = (): void => {
      const meta = CAMPAIGN_CHAPTER_CATALOG[this.selectedIndex];
      if (!meta || !campaignProgress.isUnlocked(meta.id)) return;
      const carried = this.carriedIndex >= 0 ? unlockedEndCards[this.carriedIndex] : undefined;
      this.startCampaignChapter(meta.id, carried);
    };
    const onEsc = (): void => { this.scene.start('TitleScene'); };

    this.input.keyboard?.on('keydown-LEFT', onLeft);
    this.input.keyboard?.on('keydown-RIGHT', onRight);
    this.input.keyboard?.on('keydown-UP', onUp);
    this.input.keyboard?.on('keydown-DOWN', onDown);
    this.input.keyboard?.on('keydown-TAB', onTab);
    this.input.keyboard?.on('keydown-ENTER', onEnter);
    this.input.keyboard?.on('keydown-ESC', onEsc);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-LEFT', onLeft);
      this.input.keyboard?.off('keydown-RIGHT', onRight);
      this.input.keyboard?.off('keydown-UP', onUp);
      this.input.keyboard?.off('keydown-DOWN', onDown);
      this.input.keyboard?.off('keydown-TAB', onTab);
      this.input.keyboard?.off('keydown-ENTER', onEnter);
      this.input.keyboard?.off('keydown-ESC', onEsc);
    });
  }

  private createCampaignCard(
    meta: CampaignChapterMeta,
    x: number,
    y: number,
    w: number,
    h: number,
    unlocked: boolean,
    completed: boolean,
    index: number,
  ): Phaser.GameObjects.Container {
    const panel = this.add.graphics();
    const orderLabel = this.add.text(0, 26, `第 ${String(meta.order).padStart(2, '0')} 章`, {
      fontFamily: FONT, fontSize: '15px', color: unlocked ? '#302820' : '#6E655A',
    }).setOrigin(0.5);
    const title = this.add.text(0, 74, meta.title, {
      fontFamily: FONT, fontSize: '34px', color: unlocked ? '#1B1712' : '#6E655A',
    }).setOrigin(0.5);
    const seal = this.add.text(0, 134, completed ? '过' : (unlocked ? '启' : '封'), {
      fontFamily: FONT, fontSize: '18px',
      color: completed ? '#A6231A' : (unlocked ? '#9E6B3C' : '#6E655A'),
      backgroundColor: completed ? '#E7DFCC' : undefined,
      padding: { x: 8, y: 2 },
    }).setOrigin(0.5);
    const card = this.add.container(x, y, [panel, orderLabel, title, seal]);
    card.setSize(w, h).setInteractive(new Phaser.Geom.Rectangle(-w / 2, 0, w, h), Phaser.Geom.Rectangle.Contains);
    card.setData('panel', panel);
    card.setData('w', w);
    card.setData('h', h);
    card.on('pointerover', () => {
      const { campaignProgress } = getGameSession(this.registry);
      this.selectedIndex = index;
      this.refreshCampaignSelection(new Set(campaignProgress.getCompletedChapterIds()), (id) => campaignProgress.isUnlocked(id));
    });
    card.on('pointerdown', () => {
      const { campaignProgress } = getGameSession(this.registry);
      if (!campaignProgress.isUnlocked(meta.id)) return;
      const doneSet = new Set(campaignProgress.getCompletedChapterIds());
      const endCards = CAMPAIGN_CHAPTER_CATALOG.filter((c) => doneSet.has(c.id)).map((c) => c.endCardId);
      const carried = this.carriedIndex >= 0 ? endCards[this.carriedIndex] : undefined;
      this.startCampaignChapter(meta.id, carried);
    });
    return card;
  }

  private refreshCarryHint(unlockedEndCards: string[]): void {
    if (!this.carryHint) return;
    if (!unlockedEndCards.length) {
      this.carryHint.setText('通关任意章后可携带 1 张章尾卡开局（当前暂无已解锁章尾卡）');
      return;
    }
    const label = this.carriedIndex >= 0 ? unlockedEndCards[this.carriedIndex] : '不携带';
    this.carryHint.setText(`开章携带章尾卡（点击 / Tab 切换）：${label}`);
  }

  private refreshCampaignSelection(completed: Set<string>, isUnlocked: (id: string) => boolean): void {
    this.cards.forEach((card, idx) => {
      const meta = CAMPAIGN_CHAPTER_CATALOG[idx];
      const unlocked = isUnlocked(meta.id);
      const selected = idx === this.selectedIndex;
      const panel = card.getData('panel') as Phaser.GameObjects.Graphics;
      const w = card.getData('w') as number;
      const h = card.getData('h') as number;
      panel.clear();
      panel.fillStyle(COLORS.paper, unlocked ? (selected ? 0.98 : 0.84) : 0.34);
      panel.fillRect(-w / 2, 0, w, h);
      panel.lineStyle(selected ? 3 : 1, selected ? COLORS.cinnabar : COLORS.soot, selected ? 0.92 : 0.5);
      panel.strokeRect(-w / 2, 0, w, h);
    });
    const meta = CAMPAIGN_CHAPTER_CATALOG[this.selectedIndex];
    const unlocked = isUnlocked(meta.id);
    const done = completed.has(meta.id);
    this.detailTitle.setText(`第 ${String(meta.order).padStart(2, '0')} 章 · ${meta.title}${done ? '（已过）' : (unlocked ? '' : '（未启）')}`);
    this.detailCopy.setText(unlocked ? meta.nextHint : '请先完成上一章主线以解封此卷。');
  }

  private startCampaignChapter(chapterId: string, carriedEndCardId?: string): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(260, 27, 23, 18);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('CampaignStoryScene', { chapterId, carriedEndCardId });
    });
  }

  private buildLegacyView(width: number): void {
    const states = this.progress.getLevelStates();
    const preferred = this.preferredLevelId ?? this.progress.getContinueLevelId();
    this.selectedIndex = Math.max(0, states.findIndex((state) => state.level.id === preferred));

    this.add.text(64, 42, '旧版卷宗（24 场）', { fontFamily: FONT, fontSize: '38px', color: '#E7DFCC', stroke: '#1b1712', strokeThickness: 3 });
    this.add.text(66, 94, '保留历史 V1 存档与旧版六关试玩', { fontFamily: FONT, fontSize: '17px', color: '#E7DFCC', stroke: '#1b1712', strokeThickness: 2 });

    const toggleCampaign = this.add.text(width - 170, 48, '新版十章', {
      fontFamily: FONT, fontSize: '18px', color: '#E7DFCC', stroke: '#1b1712', strokeThickness: 2,
    }).setOrigin(1, 0).setDepth(10).setInteractive({ useHandCursor: true });
    toggleCampaign.on('pointerdown', () => this.scene.restart({ mode: 'campaign' }));

    const startX = 198;
    const gap = 177;
    this.cards = states.map((state, index) => this.createChapterCard(state, startX + gap * index, 188, index));

    this.detailTitle = this.add.text(width / 2, 590, '', { fontFamily: FONT, fontSize: '24px', color: '#E7DFCC', stroke: '#1b1712', strokeThickness: 3 }).setOrigin(0.5);
    this.detailCopy = this.add.text(width / 2, 628, '', { fontFamily: FONT, fontSize: '16px', color: '#F2ECE0', stroke: '#1b1712', strokeThickness: 2 }).setOrigin(0.5);

    this.refreshSelection(states);
    const onLeft = (): void => this.moveSelection(-1, states);
    const onRight = (): void => this.moveSelection(1, states);
    const onEnter = (): void => this.tryStart(states[this.selectedIndex]);
    const onEsc = (): void => { this.scene.start('TitleScene'); };
    this.input.keyboard?.on('keydown-LEFT', onLeft);
    this.input.keyboard?.on('keydown-RIGHT', onRight);
    this.input.keyboard?.on('keydown-ENTER', onEnter);
    this.input.keyboard?.on('keydown-ESC', onEsc);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-LEFT', onLeft);
      this.input.keyboard?.off('keydown-RIGHT', onRight);
      this.input.keyboard?.off('keydown-ENTER', onEnter);
      this.input.keyboard?.off('keydown-ESC', onEsc);
    });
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
      fontFamily: FONT, fontSize: '17px', color: state.isUnlocked ? '#302820' : '#6E655A',
    }).setOrigin(0.5);
    const title = this.add.text(0, 96, [...state.level.title].join('\n'), {
      fontFamily: FONT, fontSize: '34px', color: state.isUnlocked ? '#1B1712' : '#6E655A', align: 'center', lineSpacing: 8,
    }).setOrigin(0.5, 0);
    const mark = this.add.text(0, 286, state.isCompleted ? '过' : state.isUnlocked ? '启' : '封', {
      fontFamily: FONT, fontSize: '21px', color: state.isCompleted ? '#A6231A' : '#6E655A',
      backgroundColor: state.isCompleted ? '#E7DFCC' : undefined, padding: { x: 7, y: 5 },
    }).setOrigin(0.5);
    const card = this.add.container(x, y, [panel, number, title, mark]);
    card.setSize(140, 350).setInteractive(new Phaser.Geom.Rectangle(-70, 0, 140, 350), Phaser.Geom.Rectangle.Contains);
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
      panel.fillStyle(COLORS.paper, states[index].isUnlocked ? (index === this.selectedIndex ? 1 : 0.82) : 0.34);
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
