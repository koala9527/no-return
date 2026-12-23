import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';
import { CARD_CATALOG, CARD_REWARDS, CARD_SCHOOLS, CARD_SLOT_COUNT, type CardDefinition, type CardSchool } from '@/config/card-config';
import { CHAPTER_SECRETS } from '@/config/chapter-secret-config';
import { CAMPAIGN_CHAPTER_CATALOG } from '@/config/campaign-chapters';
import { CAMPAIGN_STORY_SLICES } from '@/config/campaign-story-slices';
import { CardRun } from '@/gameplay/cards/card-run';
import type { LevelConfig } from '@/gameplay/level/types';
import type { SecretJournal } from '@/gameplay/level/secret-journal';

const FONT = '"STKaiti", "KaiTi", "SimSun", serif';
const INK = '#302820';
type MenuView = 'draft' | 'loadout' | 'catalog' | 'campaign-codex' | 'journal' | null;

/** 宣纸心诀与旅途卷宗；只发显式选择命令，暂停/战斗生命周期交给场景。 */
export class ChapterMenus {
  readonly container: Phaser.GameObjects.Container;
  private view: MenuView = null;
  private focus = 0;
  private codexPage = 0;
  private ids: string[] = [];
  private confirm: () => void = () => undefined;
  private back: () => void = () => undefined;
  private select: (index: number) => void = () => undefined;
  private reroll: () => void = () => undefined;
  private focusFrame?: Phaser.GameObjects.Rectangle;

  constructor(private readonly scene: Phaser.Scene) {
    this.container = scene.add.container(GAME_CONFIG.width / 2, GAME_CONFIG.height / 2).setDepth(2450).setVisible(false);
  }

  /** 场景键盘入口先交给当前菜单，避免确认同时触发战斗。 */
  handleKey(event: KeyboardEvent): void {
    if (!this.container.visible || event.repeat) return;
    if (event.code === 'Escape') this.back();
    else if (event.code === 'Enter' || event.code === 'Space') this.confirm();
    else if (/^Digit[1-9]$/.test(event.code)) this.select(Number(event.code.slice(-1)) - 1);
    else if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      if (this.view === 'campaign-codex') {
        this.select(event.code === 'ArrowLeft' ? 0 : 1);
      } else {
        this.select((this.focus + (event.code === 'ArrowLeft' ? 2 : 1)) % 3);
      }
    } else if (event.code === 'KeyR') this.reroll();
  }

  /** 用于只读浏览器验收，不暴露 UI/游戏修改入口。 */
  snapshot(): object {
    return {
      view: this.view,
      focus: this.focus,
      ids: [...this.ids],
      ...(this.view === 'campaign-codex' ? { codexPage: this.codexPage, codexTotal: 40 } : {}),
    };
  }

  /** 清理旧操作，阻止隐藏菜单接收重复确认。 */
  hide(): void {
    this.container.setVisible(false); this.view = null;
    this.confirm = this.back = this.reroll = () => undefined; this.select = () => undefined;
  }

  /** 三选一：点击/数字键先聚焦，确认再领取；换签只消耗已有彩蛋奖励。 */
  showDraft(run: CardRun, choose: (id: string) => void, close: () => void): void {
    const state = run.snapshot();
    if (!state.pending) return;
    const reward = CARD_REWARDS.find((item) => item.id === state.pending!.id)!;
    this.base('draft', '拾一页心诀', reward.story, `第 ${state.claimed.length + 1} / 6 签 · 免费三选一`);
    this.ids = [...state.pending.cards];
    this.focus = 0;
    this.ids.forEach((id, index) => this.portrait(CARD_CATALOG.find((card) => card.id === id)!, (index - 1) * 345, -4, () => this.select(index)));
    this.focusFrame = this.scene.add.rectangle(-345, -4, 308, 340).setStrokeStyle(3, 0xa6231a).setFillStyle(0, 0);
    this.container.add(this.focusFrame);
    const chosen = this.button(350, 258, '带走此诀 · Enter', () => this.confirm(), true, 270);
    this.select = (index) => {
      if (index < 0 || index >= this.ids.length) return;
      this.focus = index; this.focusFrame?.setX((index - 1) * 345);
      chosen.setText(`带走「${CARD_CATALOG.find((card) => card.id === this.ids[index])!.name}」`);
    };
    this.confirm = () => choose(this.ids[this.focus]);
    this.back = close;
    this.reroll = () => { if (run.reroll()) this.showDraft(run, choose, close); };
    this.text(-510, 190, '1–3 / ← → 选诀 · Enter 收下 · Esc 暂存候选', 19, '#665340');
    this.text(-510, 217, state.equipped.length < CARD_SLOT_COUNT ? '前三张自动装备；同系两张即成组合。' : '三槽已满：新心诀收入行囊，可取下旧诀再装备。', 18, INK);
    this.button(-366, 266, state.rerolls ? `换签 ×${state.rerolls} · R` : '换签 0 · 探索彩蛋获取', () => this.reroll(), false, 280, state.rerolls > 0);
    this.button(-48, 266, '查看组合', () => this.showCatalog(() => this.showDraft(run, choose, close)), false, 220);
    this.select(0);
  }

  /** 最多六张已得心诀；点击或数字键装卸，三槽满时明确提示。 */
  showLoadout(run: CardRun, changed: () => void, close: () => void, notice = ''): void {
    const state = run.snapshot();
    this.base('loadout', '心诀 · 行囊', '三张生效，同系成式。先取下，再换入；一击必杀的规则不变。', `已得 ${state.owned.length} / 6 · 已装 ${state.equipped.length} / 3`);
    this.ids = [...state.owned];
    this.select = (index) => {
      const id = this.ids[index]; if (!id) return;
      const ok = run.toggle(id); changed();
      this.showLoadout(run, changed, close, ok ? '搭配已更新，继续战斗即按当前心诀生效。' : '三槽已满：先点击一张「已装备」心诀取下，再装新诀。');
    };
    this.ids.forEach((id, index) => {
      const card = CARD_CATALOG.find((item) => item.id === id)!;
      const school = CARD_SCHOOLS[card.school];
      const x = (index % 3 - 1) * 346; const y = Math.floor(index / 3) * 160 - 104;
      const equipped = state.equipped.includes(id);
      this.box(x, y, 324, 140, equipped ? 0xf4ebd8 : 0xd8cfbc, equipped ? school.color : 0xa79b86, () => this.select(index));
      this.text(x - 141, y - 53, `${index + 1} · ${school.name}系`, 17, school.ink);
      this.text(x + 136, y - 53, equipped ? `已装备 ${state.equipped.indexOf(id) + 1}` : '行囊 · 未装备', 16, school.ink).setOrigin(1, 0);
      this.text(x - 141, y - 23, card.name, 30, INK);
      this.text(x - 141, y + 27, card.description, 20, INK);
    });
    if (this.ids.length === 0) this.text(0, -26, '还没有心诀\n开始第一章，从山门石匣中选取第一张。', 25, INK, 850).setOrigin(0.5);
    this.text(-510, 154, `生效组合：${run.effects.combos.join(' · ') || '尚未成式（同系 2 张 / 3 张可激活）'}`, 23, '#8B2F25');
    this.text(-510, 193, notice || '1–6 / 点击装卸 · 心诀随重试保留；重开、退出或刷新会重置。', 18, '#665340');
    this.button(-353, 263, '九诀图鉴 · 组合一览', () => this.showCatalog(() => this.showLoadout(run, changed, close)), false, 320);
    this.button(352, 263, '继续旅途 · Enter', close, true, 280);
    this.confirm = this.back = close;
  }

  /** 十章 40 张固定心诀总览图鉴（分两页展示：第 1–5 章 / 第 6–10 章），不产生任何副作用。 */
  showCampaignCodex(collectedIds: readonly string[], close: () => void, page = 0): void {
    const safePage = page === 1 ? 1 : 0;
    const collected = new Set(collectedIds);
    const chapters = CAMPAIGN_CHAPTER_CATALOG.slice(safePage * 5, safePage * 5 + 5);
    this.base(
      'campaign-codex',
      '十章心诀图鉴',
      `十章共 40 张固定 Boss 心诀（每章 3 张小 Boss + 1 张章尾卡）。当前已收录 ${collected.size} / 40。`,
      safePage === 0 ? '第 1–5 章 · 1 / 2 页' : '第 6–10 章 · 2 / 2 页',
    );
    this.codexPage = safePage;
    this.focus = safePage;
    this.ids = [];

    const colW = 248;
    const rowH = 72;
    const startX = -384;
    const startY = -126;

    chapters.forEach((meta, rowIdx) => {
      const slice = CAMPAIGN_STORY_SLICES[meta.id];
      const fixed = slice?.fixedCards ?? [];
      fixed.forEach((card, colIdx) => {
        this.ids.push(card.id);
        const x = startX + colIdx * (colW + 8);
        const y = startY + rowIdx * (rowH + 6);
        const owned = collected.has(card.id);
        const school = CARD_SCHOOLS[card.school];
        this.box(
          x,
          y,
          colW,
          rowH,
          owned ? 0xf5ecd8 : 0xdad1be,
          owned ? (card.isChapterEndCard ? 0xa6231a : school.color) : 0xa79b86,
        );
        this.text(x - colW / 2 + 10, y - 28, `${String(meta.order).padStart(2, '0')} ${meta.title} · ${school.name}${card.isChapterEndCard ? ' · 章尾' : ''}`, 12, owned ? school.ink : '#6E655A');
        this.text(x - colW / 2 + 10, y - 9, card.name, 19, owned ? '#1B1712' : '#5F564B');
        this.text(x - colW / 2 + 10, y + 14, card.description, 13, owned ? INK : '#6E655A');
        this.text(x + colW / 2 - 10, y - 26, owned ? '已录' : '待得', 12, owned ? '#A6231A' : '#6E655A').setOrigin(1, 0);
      });
    });

    this.button(-360, 270, '1–5 章', () => this.showCampaignCodex(collectedIds, close, 0), safePage === 0, 160);
    this.button(-180, 270, '6–10 章', () => this.showCampaignCodex(collectedIds, close, 1), safePage === 1, 160);
    this.button(70, 270, '九诀与套装一览', () => this.showCatalog(() => this.showCampaignCodex(collectedIds, close, safePage)), false, 240);
    this.button(360, 270, '返回 · Esc', close, true, 220);
    this.select = (target) => {
      if (target === 0 || target === 1) this.showCampaignCodex(collectedIds, close, target);
    };
    this.confirm = this.back = close;
  }

  /** 图鉴无抽取/装备副作用；按流派分组三张，并显示两件和三件组合条件。 */
  showCatalog(close: () => void, selected = 0): void {
    const schools: CardSchool[] = ['wind', 'blade', 'calm'];
    const school = schools[selected]; const data = CARD_SCHOOLS[school];
    this.base('catalog', '九诀 · 三式', '全卡等权抽取；已得心诀不再入候选。没有稀有度，也没有付费抽取。', '局内心诀图鉴');
    this.focus = selected;
    schools.forEach((id, index) => this.button((index - 1) * 240, -169, `${index + 1} · ${CARD_SCHOOLS[id].name}系`, () => this.select(index), index === selected, 220));
    const cards = CARD_CATALOG.filter((card) => card.school === school);
    this.ids = cards.map((card) => card.id);
    cards.forEach((card, index) => this.portrait(card, (index - 1) * 345, 30, undefined, true));
    this.text(-510, 204, data.combos.map((combo) => `${combo.count} 张「${combo.name}」${combo.text}`).join('　｜　'), 20, data.ink);
    this.text(-510, 274, '1–3 / ← → 切换流派 · Esc 返回', 18, '#665340');
    this.button(359, 269, '返回 · Enter', close, true, 260);
    this.select = (index) => { if (index < 3 && index >= 0) this.showCatalog(close, index); };
    this.confirm = this.back = close;
  }

  /** 路线与彩蛋日志：未发现只给线索，已发现展示回忆，不泄露强制目标。 */
  showJournal(level: LevelConfig, defeated: number, journal: SecretJournal, close: () => void): void {
    this.base('journal', '山道 · 拾遗', '循浅色山道走向故人。彩蛋与故事建筑可自由探索，不影响主线通关。', `主线 ${defeated} / ${level.enemyEncounters.length} · 拾遗 ${journal.discovered.length} / 3`);
    const sections = level.sections ?? [];
    const line = this.scene.add.graphics().lineStyle(2, 0x8e7860, 0.5).lineBetween(-440, -120, 440, -120);
    this.container.add(line);
    sections.forEach((section, index) => {
      const x = -440 + index * 176;
      const complete = defeated >= section.afterDefeated + section.encounterCount;
      const active = defeated >= section.afterDefeated && !complete;
      this.container.add(this.scene.add.circle(x, -120, 24, active ? 0xa6231a : complete ? 0x477d78 : 0xb7ab93));
      this.text(x, -135, complete ? '✓' : String(index + 1), 25, '#F3EBD9').setOrigin(0.5, 0);
      this.text(x, -81, section.title, 22, INK).setOrigin(0.5, 0);
      this.text(x, -48, complete ? '已走过' : active ? '正在此处' : '尚未抵达', 16, '#665340').setOrigin(0.5, 0);
    });
    CHAPTER_SECRETS.forEach((secret, index) => {
      const found = journal.discovered.includes(secret.id); const x = (index - 1) * 346;
      this.box(x, 92, 324, 180, found ? 0xf4ebd8 : 0xd8cfbc, found ? 0x477d78 : 0xa79b86);
      this.text(x - 140, 13, found ? `已发现 · ${secret.name}` : `拾遗 ${index + 1} · 尚待发现`, 23, found ? '#285D57' : INK);
      this.text(x - 140, 55, found ? secret.story : secret.hint, 18, INK, 280);
    });
    const activeSection = sections.find((section) => defeated < section.afterDefeated + section.encounterCount)
      ?? sections[sections.length - 1];
    const buildings = level.layout?.buildings.filter((building) => !activeSection || building.districtId === activeSection.id) ?? [];
    const count = level.layout?.buildings.length ?? 0;
    this.text(-510, 195, `本区建筑：${buildings.map((building) => building.name).join(' / ')}（全章 ${count} 处）`, 17, '#665340');
    this.text(-510, 217, '沿细石路入门按 F 阅读遗闻 · 彩蛋首次发现各获 1 次换签', 16, '#665340');
    this.button(0, 269, '返回旅途 · Enter', close, true, 300);
    this.confirm = this.back = close;
  }

  private base(view: MenuView, title: string, subtitle: string, note: string): void {
    this.hide(); this.container.removeAll(true); this.view = view; this.focus = 0; this.ids = [];
    this.container.setVisible(true);
    this.box(0, 0, GAME_CONFIG.width, GAME_CONFIG.height, 0x101518, 0x101518, () => undefined, 0.92);
    this.box(0, 0, 1140, 640, 0xe7dfcc, 0x9e6b3c);
    this.text(-510, -282, title, 38, '#241F19');
    this.text(510, -268, note, 18, '#8B2F25').setOrigin(1, 0);
    this.text(-510, -224, subtitle, 20, '#665340', 1020);
    this.container.add(this.scene.add.graphics().lineStyle(1, 0x8e7860, 0.35).lineBetween(-510, -185, 510, -185));
  }

  private portrait(card: CardDefinition, x: number, y: number, action?: () => void, compact = false): void {
    const school = CARD_SCHOOLS[card.school];
    const height = compact ? 286 : 326;
    this.box(x, y, 294, height, 0xf1e8d4, school.color, action);
    this.text(x - 119, y - height / 2 + 18, `${school.name}系 · 心诀`, 18, school.ink);
    this.text(x, y - 86, card.glyph, compact ? 65 : 82, school.ink).setOrigin(0.5, 0);
    this.text(x, y + 2, card.name, 32, INK).setOrigin(0.5, 0);
    this.text(x, y + 52, card.description, 20, school.ink).setOrigin(0.5, 0);
    this.text(x, y + 95, card.flavor, 17, '#76654C').setOrigin(0.5, 0);
    if (!compact) this.text(x, y + 135, '点击选中 · 确认带走', 16, '#76654C').setOrigin(0.5, 0);
  }

  private text(x: number, y: number, value: string, size: number, color: string, wrap?: number): Phaser.GameObjects.Text {
    const item = this.scene.add.text(x, y, value, { fontFamily: FONT, fontSize: `${size}px`, color, lineSpacing: 7,
      ...(wrap ? { wordWrap: { width: wrap, useAdvancedWrap: true } } : {}) });
    this.container.add(item); return item;
  }

  private box(x: number, y: number, width: number, height: number, color: number, border: number, action?: () => void, alpha = 1): Phaser.GameObjects.Rectangle {
    const box = this.scene.add.rectangle(x, y, width, height, color, alpha).setStrokeStyle(1, border, 0.8);
    if (action) {
      box.setInteractive({ useHandCursor: width < GAME_CONFIG.width });
      box.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => { event.stopPropagation(); action(); });
    }
    this.container.add(box); return box;
  }

  private button(x: number, y: number, label: string, action: () => void, primary = false, width = 240, enabled = true): Phaser.GameObjects.Text {
    const box = this.box(x, y, width, 52, primary ? 0xa6231a : 0xd7ccb6, primary ? 0xa6231a : 0x8e7860, enabled ? action : undefined);
    if (enabled) {
      box.on('pointerover', () => box.setStrokeStyle(3, 0xa6231a));
      box.on('pointerout', () => box.setStrokeStyle(1, primary ? 0xa6231a : 0x8e7860));
    }
    return this.text(x, y, label, 20, enabled ? primary ? '#F3EBD9' : INK : '#807461').setOrigin(0.5);
  }
}
