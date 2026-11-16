import Phaser from 'phaser';
import { GAME_CONFIG } from '@/config/game-config';

const FONT = '"STKaiti", "KaiTi", "SimSun", serif';

/** 所有弹窗共用明确的主操作与屏幕坐标，游戏逻辑由场景控制。 */
export interface BattlePanelContent {
  seal: string;
  title: string;
  subtitle: string;
  body: string;
  footnote: string;
  buttons: { label: string; action: () => void }[];
  audio?: { label: string; cycle: () => string };
}

/** 初次引导、暂停、死亡与通关的中文面板。 */
export class BattlePanels {
  readonly container: Phaser.GameObjects.Container;
  private primary: (() => void) | null = null;

  constructor(private readonly scene: Phaser.Scene) {
    this.container = scene.add.container(GAME_CONFIG.width / 2, GAME_CONFIG.height / 2)
      .setDepth(2400).setVisible(false);
  }

  /** 替换面板内容；所有子图元随容器销毁，不残留输入监听。 */
  show(content: BattlePanelContent): void {
    this.container.removeAll(true);
    const s = this.scene;
    const backdrop = s.add.rectangle(0, 0, GAME_CONFIG.width, GAME_CONFIG.height, 0x0c1013, 0.8).setInteractive();
    // 截断 pointerdown，避免按钮点击同时落到摇杆/攻击输入。
    backdrop.on('pointerdown', (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => event.stopPropagation());
    const paper = s.add.rectangle(0, 0, 800, 520, 0xe7dfcc, 0.99).setStrokeStyle(2, 0x9e6b3c, 0.9);
    const line = s.add.graphics().lineStyle(1, 0x6e655a, 0.35).lineBetween(-340, -121, 340, -121);
    const title = s.add.text(0, -197, content.title, { fontFamily: FONT, fontSize: '38px', color: '#1B1712' }).setOrigin(0.5);
    const seal = s.add.text(-341, -197, content.seal, { fontFamily: FONT, fontSize: '27px', color: '#E7DFCC', backgroundColor: '#A6231A', padding: { x: 9, y: 7 } }).setOrigin(0.5);
    const subtitle = s.add.text(0, -146, content.subtitle, { fontFamily: FONT, fontSize: '19px', color: '#665340' }).setOrigin(0.5);
    const body = s.add.text(0, -94, content.body, { fontFamily: FONT, fontSize: '20px', color: '#302820', align: 'center', lineSpacing: 15, wordWrap: { width: 708, useAdvancedWrap: true } }).setOrigin(0.5, 0);
    const footnote = s.add.text(0, 231, content.footnote, { fontFamily: FONT, fontSize: '15px', color: '#665340' }).setOrigin(0.5);
    this.container.add([backdrop, paper, line, title, seal, subtitle, body, footnote]);
    content.buttons.forEach((button, index) => {
      const x = (index - (content.buttons.length - 1) / 2) * 234;
      const primary = index === 0;
      const bg = s.add.rectangle(x, 172, 220, 54, primary ? 0xa6231a : 0x302820, primary ? 1 : 0.08)
        .setStrokeStyle(1, primary ? 0xa6231a : 0x6e655a, 0.8).setInteractive({ useHandCursor: true });
      const text = s.add.text(x, 172, button.label, { fontFamily: FONT, fontSize: '20px', color: primary ? '#E7DFCC' : '#302820' }).setOrigin(0.5);
      bg.on('pointerover', () => bg.setFillStyle(0x9e6b3c, primary ? 1 : 0.22));
      bg.on('pointerout', () => bg.setFillStyle(primary ? 0xa6231a : 0x302820, primary ? 1 : 0.08));
      bg.on('pointerdown', (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => { event.stopPropagation(); button.action(); });
      this.container.add([bg, text]);
    });
    if (content.audio) {
      const audio = content.audio;
      const toggle = s.add.text(0, 95, audio.label, { fontFamily: FONT, fontSize: '21px', color: '#8B241C', padding: { x: 22, y: 12 } })
        .setOrigin(0.5).setInteractive({ useHandCursor: true });
      toggle.on('pointerdown', (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => { event.stopPropagation(); toggle.setText(audio.cycle()); });
      this.container.add(toggle);
    }
    this.primary = content.buttons[0]?.action ?? null;
    this.container.setVisible(true);
  }

  /** Enter 执行当前主操作；隐藏状态不消费战斗键盘。 */
  confirm(): void { if (this.container.visible) this.primary?.(); }

  /** 关闭弹窗并撤销主操作，防止重复 Enter 触发过期操作。 */
  hide(): void { this.container.setVisible(false); this.primary = null; }
}
